-- P7.4: Fuel & Cash radar and network coverage reports.
--
-- 1. supply_reports: "had fuel" / "no fuel", "ATM gave cash" / "ATM empty".
--    A report is about a rider-added help point (help_point_id) or a fuel
--    station / ATM from OpenStreetMap (osm_ref, e.g. 'node/123'; OSM data is
--    fetched live by the app, never copied in). The app shows the latest
--    report from the last 24 hours.
-- 2. network_reports: which carrier had what signal at a spot. Pins are
--    rounded to ~100 m so a report doesn't pin a rider to their exact spot.
--
-- Both are public to read without the reporter's id (column grants), and only
-- signed-in riders add them. Riders can't edit or delete reports; a rider's
-- new report on the same target replaces their recent one. Admins can delete.
-- Reports can be queued offline (offlineQueue), so observed_at is when the
-- rider saw it, clamped to the last 2 days.

/* ─── 1. fuel and cash ─── */

CREATE TABLE public.supply_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  help_point_id uuid REFERENCES public.help_points(id) ON DELETE CASCADE,
  osm_ref text CHECK (osm_ref ~ '^(node|way)/[0-9]{1,15}$'),
  kind text NOT NULL CHECK (kind IN ('fuel', 'atm')),
  status text NOT NULL CHECK (status IN ('available', 'out')),
  observed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((help_point_id IS NULL) <> (osm_ref IS NULL))
);

CREATE INDEX supply_reports_recent_idx ON public.supply_reports (observed_at DESC);
CREATE INDEX supply_reports_user_idx ON public.supply_reports (user_id, created_at DESC);

ALTER TABLE public.supply_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.supply_reports FROM anon, authenticated;
GRANT SELECT (id, help_point_id, osm_ref, kind, status, observed_at, created_at)
  ON public.supply_reports TO anon, authenticated;
GRANT INSERT (help_point_id, osm_ref, kind, status, observed_at) ON public.supply_reports TO authenticated;
GRANT DELETE ON public.supply_reports TO authenticated;

CREATE POLICY "Fuel and cash reports are public" ON public.supply_reports
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Signed-in riders report fuel and cash" ON public.supply_reports
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins delete fuel and cash reports" ON public.supply_reports
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- SECURITY DEFINER so it can replace the rider's own recent report (riders
-- have no delete rights of their own).
CREATE OR REPLACE FUNCTION public.guard_supply_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  point_kind text;
BEGIN
  IF uid IS NULL THEN
    RETURN NEW; -- service role or a migration
  END IF;
  NEW.user_id := uid;
  NEW.created_at := now();
  NEW.observed_at := least(now(), greatest(coalesce(NEW.observed_at, now()), now() - interval '2 days'));

  IF NEW.help_point_id IS NOT NULL THEN
    SELECT kind INTO point_kind FROM public.help_points WHERE id = NEW.help_point_id;
    IF point_kind IS DISTINCT FROM NEW.kind THEN
      RAISE EXCEPTION 'That help point isn''t a % stop', NEW.kind USING ERRCODE = '22023';
    END IF;
  END IF;

  IF (SELECT count(*) FROM public.supply_reports
      WHERE user_id = uid AND created_at > now() - interval '1 day') >= 30 THEN
    RAISE EXCEPTION 'You can send 30 fuel and cash reports a day' USING ERRCODE = '54000';
  END IF;

  -- Changed your mind, or tapped twice: the newer report replaces yours from the last 6 hours.
  DELETE FROM public.supply_reports
  WHERE user_id = uid
    AND observed_at > now() - interval '6 hours'
    AND help_point_id IS NOT DISTINCT FROM NEW.help_point_id
    AND osm_ref IS NOT DISTINCT FROM NEW.osm_ref;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_supply_report() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER guard_supply_report
  BEFORE INSERT ON public.supply_reports
  FOR EACH ROW EXECUTE FUNCTION public.guard_supply_report();

/* ─── 2. network coverage ─── */

CREATE TABLE public.network_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  carrier text NOT NULL CHECK (carrier IN ('jio', 'airtel', 'bsnl', 'vi')),
  signal text NOT NULL CHECK (signal IN ('none', 'calls', 'data')),
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  observed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX network_reports_geo_idx ON public.network_reports (lat, lng);
CREATE INDEX network_reports_user_idx ON public.network_reports (user_id, created_at DESC);

ALTER TABLE public.network_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.network_reports FROM anon, authenticated;
GRANT SELECT (id, carrier, signal, lat, lng, observed_at, created_at) ON public.network_reports TO anon, authenticated;
GRANT INSERT (carrier, signal, lat, lng, observed_at) ON public.network_reports TO authenticated;
GRANT DELETE ON public.network_reports TO authenticated;

CREATE POLICY "Signal reports are public" ON public.network_reports
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Signed-in riders report signal" ON public.network_reports
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins delete signal reports" ON public.network_reports
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.guard_network_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RETURN NEW;
  END IF;
  NEW.user_id := uid;
  NEW.created_at := now();
  NEW.observed_at := least(now(), greatest(coalesce(NEW.observed_at, now()), now() - interval '2 days'));
  NEW.lat := round(NEW.lat::numeric, 3)::double precision;
  NEW.lng := round(NEW.lng::numeric, 3)::double precision;

  IF NEW.lng NOT BETWEEN 88.0 AND 97.5 OR NEW.lat NOT BETWEEN 21.9 AND 29.5 THEN
    RAISE EXCEPTION 'Signal reports are for Northeast India' USING ERRCODE = '22023';
  END IF;

  IF (SELECT count(*) FROM public.network_reports
      WHERE user_id = uid AND created_at > now() - interval '1 day') >= 30 THEN
    RAISE EXCEPTION 'You can send 30 signal reports a day' USING ERRCODE = '54000';
  END IF;

  -- Your own report for the same carrier within ~300 m in the last 6 hours is replaced.
  DELETE FROM public.network_reports
  WHERE user_id = uid
    AND carrier = NEW.carrier
    AND observed_at > now() - interval '6 hours'
    AND abs(lat - NEW.lat) < 0.003
    AND abs(lng - NEW.lng) < 0.003;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_network_report() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER guard_network_report
  BEFORE INSERT ON public.network_reports
  FOR EACH ROW EXECUTE FUNCTION public.guard_network_report();
