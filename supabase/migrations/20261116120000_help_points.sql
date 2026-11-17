-- P7.3: help points. Mechanics, puncture shops, towing, fuel, ATMs and
-- hospitals that riders add, replacing the placeholder mechanics list.
--
-- Trust model (agreed 2026-11-05, as for community places):
--   * a new point is public at once, labelled "Community-added, unverified";
--   * 3 other riders confirming it (or an admin) verify it;
--   * admins can edit or remove any point.
-- Phone numbers are personal contact data, so they live in their own table
-- and are public only after an admin approves them. Until then only the
-- rider who added the number and admins can read it.

/* ─── 1. points ─── */

CREATE TABLE public.help_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('mechanic', 'puncture', 'towing', 'fuel', 'atm', 'hospital')),
  name text NOT NULL,
  notes text,
  state text NOT NULL,
  area text,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  open_24h boolean NOT NULL DEFAULT false,
  -- Mechanics only: what they work on.
  serves text CHECK (serves IN ('bike', 'car', 'both')),
  added_by uuid DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE SET NULL,
  verification text NOT NULL DEFAULT 'community' CHECK (verification IN ('verified', 'community')),
  confirmations integer NOT NULL DEFAULT 0,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX help_points_kind_idx ON public.help_points (kind);
CREATE INDEX help_points_added_by_idx ON public.help_points (added_by, created_at DESC);
CREATE INDEX help_points_community_idx ON public.help_points (created_at DESC) WHERE verification = 'community';

ALTER TABLE public.help_points ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Help points are public" ON public.help_points
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Signed-in riders add help points" ON public.help_points
  FOR INSERT TO authenticated
  WITH CHECK (
    (added_by = auth.uid() AND verification = 'community')
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Admins update help points" ON public.help_points
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins delete help points" ON public.help_points
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_help_points_updated_at
  BEFORE UPDATE ON public.help_points
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Rules for points added by riders. auth.uid() IS NULL = service role or a
-- migration (trusted); admins too.
CREATE OR REPLACE FUNCTION public.guard_help_point()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  dup uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.verification = 'verified' AND OLD.verification IS DISTINCT FROM 'verified' THEN
      NEW.verified_at := coalesce(NEW.verified_at, now());
    ELSIF NEW.verification = 'community' THEN
      NEW.verified_at := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF uid IS NULL OR public.has_role(uid, 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  NEW.added_by := uid;
  NEW.verification := 'community';
  NEW.confirmations := 0;
  NEW.verified_at := NULL;
  NEW.name := btrim(regexp_replace(NEW.name, '\s+', ' ', 'g'));
  NEW.notes := nullif(btrim(NEW.notes), '');
  NEW.area := nullif(btrim(NEW.area), '');
  IF NEW.kind <> 'mechanic' THEN
    NEW.serves := NULL;
  END IF;

  IF char_length(NEW.name) NOT BETWEEN 2 AND 80 THEN
    RAISE EXCEPTION 'Name must be 2 to 80 characters' USING ERRCODE = '22023';
  END IF;
  IF char_length(coalesce(NEW.notes, '')) > 300 THEN
    RAISE EXCEPTION 'Notes can be up to 300 characters' USING ERRCODE = '22023';
  END IF;
  IF char_length(coalesce(NEW.area, '')) > 60 THEN
    RAISE EXCEPTION 'Town or area can be up to 60 characters' USING ERRCODE = '22023';
  END IF;
  -- Numbers go in the phone field, where an admin checks them first.
  IF (NEW.name || ' ' || coalesce(NEW.notes, '') || ' ' || coalesce(NEW.area, '')) ~ '(\d[\s-]?){10,}' THEN
    RAISE EXCEPTION 'Put the phone number in the phone field' USING ERRCODE = '22023', HINT = 'phone';
  END IF;
  IF NEW.state NOT IN ('Assam', 'Meghalaya', 'Arunachal Pradesh', 'Nagaland', 'Manipur', 'Mizoram', 'Tripura', 'Sikkim') THEN
    RAISE EXCEPTION 'Pick one of the eight Northeast states' USING ERRCODE = '22023';
  END IF;
  IF NEW.lng NOT BETWEEN 88.0 AND 97.5 OR NEW.lat NOT BETWEEN 21.9 AND 29.5 THEN
    RAISE EXCEPTION 'The pin is outside Northeast India' USING ERRCODE = '22023';
  END IF;

  IF (SELECT count(*) FROM public.help_points
      WHERE added_by = uid AND created_at > now() - interval '1 day') >= 10 THEN
    RAISE EXCEPTION 'You can add 10 help points a day. Thanks for all of them!' USING ERRCODE = '54000';
  END IF;

  -- Same kind with the same name within ~2 km, or any of the same kind
  -- within ~30 m, is almost certainly already listed.
  SELECT h.id INTO dup
  FROM public.help_points h
  WHERE h.kind = NEW.kind
    AND (
      (public.slugify(h.name) = public.slugify(NEW.name)
        AND abs(h.lat - NEW.lat) < 0.02 AND abs(h.lng - NEW.lng) < 0.02)
      OR (abs(h.lat - NEW.lat) < 0.0003 AND abs(h.lng - NEW.lng) < 0.0003)
    )
  LIMIT 1;
  IF dup IS NOT NULL THEN
    RAISE EXCEPTION 'This help point is already listed' USING ERRCODE = '23505', HINT = dup::text;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_help_point
  BEFORE INSERT OR UPDATE ON public.help_points
  FOR EACH ROW EXECUTE FUNCTION public.guard_help_point();

/* ─── 2. phone numbers: public only once an admin approves ─── */

CREATE TABLE public.help_point_phones (
  help_point_id uuid PRIMARY KEY REFERENCES public.help_points(id) ON DELETE CASCADE,
  phone text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_by uuid DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.help_point_phones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Approved help point numbers are public" ON public.help_point_phones
  FOR SELECT TO anon, authenticated
  USING (status = 'approved');

CREATE POLICY "Riders see numbers they added" ON public.help_point_phones
  FOR SELECT TO authenticated
  USING (submitted_by = auth.uid());

CREATE POLICY "Admins see all help point numbers" ON public.help_point_phones
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Only the rider who added the point (or an admin) gives its number.
CREATE POLICY "Riders add a number to their own help point" ON public.help_point_phones
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR (
      submitted_by = auth.uid()
      AND EXISTS (SELECT 1 FROM public.help_points h WHERE h.id = help_point_id AND h.added_by = auth.uid())
    )
  );

CREATE POLICY "Admins review help point numbers" ON public.help_point_phones
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins delete help point numbers" ON public.help_point_phones
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.guard_help_point_phone()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  digits text;
BEGIN
  NEW.phone := btrim(regexp_replace(NEW.phone, '\s+', ' ', 'g'));
  digits := regexp_replace(NEW.phone, '\D', '', 'g');
  IF NEW.phone !~ '^\+?[0-9][0-9 -]*$' OR char_length(digits) NOT BETWEEN 10 AND 13 THEN
    RAISE EXCEPTION 'That doesn''t look like a phone number' USING ERRCODE = '22023';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      NEW.reviewed_at := CASE WHEN NEW.status = 'pending' THEN NULL ELSE now() END;
    END IF;
    RETURN NEW;
  END IF;

  IF uid IS NOT NULL AND NOT public.has_role(uid, 'admin'::app_role) THEN
    NEW.submitted_by := uid;
    NEW.status := 'pending';
    NEW.reviewed_at := NULL;
  END IF;
  NEW.created_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_help_point_phone
  BEFORE INSERT OR UPDATE ON public.help_point_phones
  FOR EACH ROW EXECUTE FUNCTION public.guard_help_point_phone();

REVOKE ALL ON public.help_point_phones FROM anon;
GRANT SELECT ON public.help_point_phones TO anon;

/* ─── 3. confirmations: "I've been here, it's real" ─── */

CREATE TABLE public.help_point_confirmations (
  help_point_id uuid NOT NULL REFERENCES public.help_points(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (help_point_id, user_id)
);

ALTER TABLE public.help_point_confirmations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Help point confirmations are public" ON public.help_point_confirmations
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Riders confirm help points as themselves" ON public.help_point_confirmations
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Riders take back their help point confirmation" ON public.help_point_confirmations
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.guard_help_point_confirmation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  point record;
BEGIN
  SELECT verification, added_by INTO point FROM public.help_points WHERE id = NEW.help_point_id;
  IF NOT FOUND OR point.verification <> 'community' THEN
    RAISE EXCEPTION 'Only unverified help points need confirming' USING ERRCODE = '22023';
  END IF;
  IF point.added_by = NEW.user_id THEN
    RAISE EXCEPTION 'You added this, so someone else has to confirm it' USING ERRCODE = '22023';
  END IF;
  NEW.created_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_help_point_confirmation
  BEFORE INSERT ON public.help_point_confirmations
  FOR EACH ROW EXECUTE FUNCTION public.guard_help_point_confirmation();

-- Keeps help_points.confirmations in sync; 3 confirmations verify the point.
-- SECURITY DEFINER: riders can't update help_points themselves.
CREATE OR REPLACE FUNCTION public.refresh_help_point_confirmations()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pid uuid := coalesce(NEW.help_point_id, OLD.help_point_id);
  n integer;
BEGIN
  SELECT count(*) INTO n FROM public.help_point_confirmations WHERE help_point_id = pid;
  UPDATE public.help_points
  SET confirmations = n,
      verification = CASE WHEN verification = 'community' AND n >= 3 THEN 'verified' ELSE verification END
  WHERE id = pid;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_help_point_confirmation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refresh_help_point_confirmations() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER refresh_help_point_confirmations
  AFTER INSERT OR DELETE ON public.help_point_confirmations
  FOR EACH ROW EXECUTE FUNCTION public.refresh_help_point_confirmations();
