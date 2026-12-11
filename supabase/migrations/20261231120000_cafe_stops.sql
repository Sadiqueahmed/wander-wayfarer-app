-- R1.45a: cafe stops, foundation.
--
-- A cafe is a kind of place (destinations.category = 'cafe'), not a new
-- section. Three parts:
-- 1. 'cafe' joins the place types.
-- 2. cafe_details: what a rider needs before riding out for a coffee
--    (hours, closed day, bike parking, a road note) and whether a rider
--    confirmed it's still open, and when. Public to read, admins write.
-- 3. cafe_reports: the "Still open?" answers. Signed-in riders add them;
--    only admins can read them, so a rider's name is never shown on a cafe.
--    An "open" answer stamps last_confirmed_at; "closed for now" hides the
--    cafe from Home until someone confirms it again; "closed for good" waits
--    for an admin to check before anything changes.
--
-- Additive only: no existing row changes.

/* ─── 1. place type ─── */

ALTER TABLE public.destinations DROP CONSTRAINT IF EXISTS destinations_category_check;
ALTER TABLE public.destinations ADD CONSTRAINT destinations_category_check CHECK (category IN (
  'town', 'village', 'valley', 'pass', 'lake', 'waterfall', 'trek', 'viewpoint',
  'monastery', 'park', 'heritage', 'island', 'cave', 'river', 'campsite', 'cafe'
));

/* ─── 2. cafe details ─── */

CREATE TABLE public.cafe_details (
  destination_id uuid PRIMARY KEY REFERENCES public.destinations(id) ON DELETE CASCADE,
  opens_at time,
  closes_at time,
  closed_day text CHECK (closed_day IN ('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun')),
  bike_parking text CHECK (bike_parking IN ('none', 'few', 'plenty')),
  road_note text CHECK (char_length(road_note) <= 120),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed_for_now', 'closed_for_good')),
  last_confirmed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.cafe_details ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.cafe_details FROM anon, authenticated;
GRANT SELECT ON public.cafe_details TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.cafe_details TO authenticated;

CREATE POLICY "Cafe details are public" ON public.cafe_details
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Admins manage cafe details" ON public.cafe_details
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

/* ─── 3. "Still open?" reports ─── */

CREATE TABLE public.cafe_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_id uuid NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  answer text NOT NULL CHECK (answer IN ('open', 'closed_for_now', 'closed_for_good')),
  changes text[] NOT NULL DEFAULT '{}'
    CHECK (changes <@ ARRAY['new_hours', 'no_bike_parking', 'road_bad']::text[]),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cafe_reports_place_idx ON public.cafe_reports (destination_id, created_at DESC);
CREATE INDEX cafe_reports_user_idx ON public.cafe_reports (user_id, created_at DESC);

ALTER TABLE public.cafe_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.cafe_reports FROM anon, authenticated;
GRANT INSERT (destination_id, answer, changes) ON public.cafe_reports TO authenticated;
GRANT SELECT, DELETE ON public.cafe_reports TO authenticated;

CREATE POLICY "Signed-in riders answer Still open" ON public.cafe_reports
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins read cafe reports" ON public.cafe_reports
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins delete cafe reports" ON public.cafe_reports
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- SECURITY DEFINER so it can replace the rider's own recent answer (riders
-- can't delete their own rows).
CREATE OR REPLACE FUNCTION public.guard_cafe_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RETURN NEW; -- service role or a migration
  END IF;
  NEW.user_id := uid;
  NEW.created_at := now();

  IF NOT EXISTS (SELECT 1 FROM public.destinations WHERE id = NEW.destination_id AND category = 'cafe') THEN
    RAISE EXCEPTION 'That place isn''t a cafe' USING ERRCODE = '22023';
  END IF;

  -- Changed your mind, or tapped twice: the newer answer replaces yours from the last 6 hours
  -- (before the daily cap, so changing your answer never counts twice).
  DELETE FROM public.cafe_reports
  WHERE user_id = uid
    AND destination_id = NEW.destination_id
    AND created_at > now() - interval '6 hours';

  IF (SELECT count(*) FROM public.cafe_reports
      WHERE user_id = uid AND created_at > now() - interval '1 day') >= 20 THEN
    RAISE EXCEPTION 'You can answer for 20 cafes a day' USING ERRCODE = '54000';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_cafe_report() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER guard_cafe_report
  BEFORE INSERT ON public.cafe_reports
  FOR EACH ROW EXECUTE FUNCTION public.guard_cafe_report();

-- What riders see changes here. A cafe an admin closed for good stays closed;
-- only an admin reopens it.
CREATE OR REPLACE FUNCTION public.apply_cafe_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.answer = 'open' THEN
    INSERT INTO public.cafe_details (destination_id, status, last_confirmed_at, updated_at)
    VALUES (NEW.destination_id, 'open', NEW.created_at, now())
    ON CONFLICT (destination_id) DO UPDATE
      SET status = 'open', last_confirmed_at = EXCLUDED.last_confirmed_at, updated_at = now()
      WHERE cafe_details.status <> 'closed_for_good';
  ELSIF NEW.answer = 'closed_for_now' THEN
    INSERT INTO public.cafe_details (destination_id, status, updated_at)
    VALUES (NEW.destination_id, 'closed_for_now', now())
    ON CONFLICT (destination_id) DO UPDATE
      SET status = 'closed_for_now', updated_at = now()
      WHERE cafe_details.status <> 'closed_for_good';
  END IF;
  -- 'closed_for_good' waits for an admin (Admin → Places → Cafe reports).
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_cafe_report() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER apply_cafe_report
  AFTER INSERT ON public.cafe_reports
  FOR EACH ROW EXECUTE FUNCTION public.apply_cafe_report();
