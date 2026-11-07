-- P3.3: riders can add places. Trust model agreed 2026-11-05:
--   * a new place is visible straight away, labelled "Community-added, unverified";
--   * it becomes verified when 3 other riders confirm it, or an admin verifies it;
--   * admins can edit or remove any place.
-- Contact details never go in here: names and descriptions with phone numbers
-- are refused (stays and anything with a phone number need admin approval).
-- Checked on production 2026-11-07: 49 places, all team-added; 1 admin.

-- ─── 1. Who added a place and how far it's been checked ───────────────────────

ALTER TABLE public.destinations
  ADD COLUMN added_by uuid REFERENCES public.profiles(user_id) ON DELETE SET NULL,
  ADD COLUMN verification text NOT NULL DEFAULT 'verified'
    CONSTRAINT destinations_verification_check CHECK (verification IN ('verified', 'community')),
  ADD COLUMN confirmations integer NOT NULL DEFAULT 0,
  ADD COLUMN verified_at timestamptz;

-- '' means "make one from the name" (the generated types then treat slug as optional).
ALTER TABLE public.destinations ALTER COLUMN slug SET DEFAULT '';

CREATE INDEX destinations_community_idx ON public.destinations (created_at DESC) WHERE verification = 'community';
CREATE INDEX destinations_added_by_idx ON public.destinations (added_by) WHERE added_by IS NOT NULL;

-- ─── 2. Slugs: '' builds one from the name; reserve paths the app uses ────────

CREATE OR REPLACE FUNCTION public.set_destination_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  base text;
  candidate text;
  n integer := 2;
  reserved constant text[] := ARRAY['add', 'new', 'edit', 'map'];
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Slugs are permanent: links to a renamed place keep working.
    NEW.slug := OLD.slug;
    RETURN NEW;
  END IF;
  base := nullif(public.slugify(coalesce(nullif(NEW.slug, ''), NEW.name)), '');
  IF base IS NULL THEN
    base := 'place';
  END IF;
  candidate := base;
  IF (candidate = ANY (reserved) OR EXISTS (SELECT 1 FROM public.destinations WHERE slug = candidate))
     AND NEW.state IS NOT NULL THEN
    candidate := base || '-' || public.slugify(NEW.state);
  END IF;
  WHILE candidate = ANY (reserved) OR EXISTS (SELECT 1 FROM public.destinations WHERE slug = candidate) LOOP
    candidate := base || '-' || n;
    n := n + 1;
  END LOOP;
  NEW.slug := candidate;
  RETURN NEW;
END;
$$;

-- ─── 3. Rules for places added by riders ─────────────────────────────────────
-- Runs before set_destination_slug (triggers fire in name order: "guard" < "set").
-- auth.uid() IS NULL = service role / migrations, which are trusted; admins too.

CREATE OR REPLACE FUNCTION public.guard_community_place()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  lng double precision;
  lat double precision;
  dup text;
BEGIN
  IF uid IS NULL OR public.has_role(uid, 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Riders only set the basics; everything else starts empty.
  NEW.added_by := uid;
  NEW.verification := 'community';
  NEW.confirmations := 0;
  NEW.verified_at := NULL;
  NEW.rating := NULL;
  NEW.review_count := 0;
  NEW.is_featured := false;
  NEW.discovery_status := 'iconic';
  NEW.entry_fee := NULL;
  NEW.duration := NULL;
  NEW.highlights := NULL;
  NEW.images := NULL;
  NEW.image_credits := '[]'::jsonb;
  NEW.slug := '';
  NEW.name := btrim(regexp_replace(NEW.name, '\s+', ' ', 'g'));
  NEW.description := nullif(btrim(NEW.description), '');

  IF char_length(NEW.name) NOT BETWEEN 2 AND 80 THEN
    RAISE EXCEPTION 'Place name must be 2 to 80 characters' USING ERRCODE = '22023';
  END IF;
  IF NEW.description IS NULL OR char_length(NEW.description) NOT BETWEEN 20 AND 600 THEN
    RAISE EXCEPTION 'Description must be 20 to 600 characters' USING ERRCODE = '22023';
  END IF;
  -- 10+ digits, allowing spaces or dashes between them, reads as a phone number.
  IF (NEW.name || ' ' || NEW.description || ' ' || coalesce(NEW.location, '')) ~ '(\d[\s-]?){10,}' THEN
    RAISE EXCEPTION 'Please leave out phone numbers' USING ERRCODE = '22023', HINT = 'phone';
  END IF;
  IF NEW.state IS NULL OR NEW.state NOT IN
     ('Assam', 'Meghalaya', 'Arunachal Pradesh', 'Nagaland', 'Manipur', 'Mizoram', 'Tripura', 'Sikkim') THEN
    RAISE EXCEPTION 'Pick one of the eight Northeast states' USING ERRCODE = '22023';
  END IF;
  IF NEW.coordinates IS NULL THEN
    RAISE EXCEPTION 'Drop a pin where the place is' USING ERRCODE = '22023';
  END IF;
  lng := NEW.coordinates[0];
  lat := NEW.coordinates[1];
  IF lng NOT BETWEEN 88.0 AND 97.5 OR lat NOT BETWEEN 21.9 AND 29.5 THEN
    RAISE EXCEPTION 'The pin is outside Northeast India' USING ERRCODE = '22023';
  END IF;

  -- Spam brake: 5 new places per rider per day.
  IF (SELECT count(*) FROM public.destinations
      WHERE added_by = uid AND created_at > now() - interval '1 day') >= 5 THEN
    RAISE EXCEPTION 'You can add 5 places a day. Thanks for all of them!' USING ERRCODE = '54000';
  END IF;

  -- Same name within ~2 km is almost certainly the same place.
  SELECT d.slug INTO dup
  FROM public.destinations d
  WHERE public.slugify(d.name) = public.slugify(NEW.name)
    AND d.coordinates IS NOT NULL
    AND (d.coordinates <-> NEW.coordinates) < 0.02
  LIMIT 1;
  IF dup IS NOT NULL THEN
    RAISE EXCEPTION 'This place is already on TripWeave' USING ERRCODE = '23505', HINT = dup;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_community_place ON public.destinations;
CREATE TRIGGER guard_community_place
  BEFORE INSERT ON public.destinations
  FOR EACH ROW EXECUTE FUNCTION public.guard_community_place();

CREATE POLICY "Signed-in users add community places"
  ON public.destinations FOR INSERT
  TO authenticated
  WITH CHECK (
    (added_by = auth.uid() AND verification = 'community')
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Admins update places"
  ON public.destinations FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins delete places"
  ON public.destinations FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- An admin marking a place verified stamps the time.
CREATE OR REPLACE FUNCTION public.stamp_place_verified()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.verification = 'verified' AND OLD.verification IS DISTINCT FROM 'verified' THEN
    NEW.verified_at := coalesce(NEW.verified_at, now());
  ELSIF NEW.verification = 'community' THEN
    NEW.verified_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER stamp_place_verified
  BEFORE UPDATE OF verification ON public.destinations
  FOR EACH ROW EXECUTE FUNCTION public.stamp_place_verified();

-- ─── 4. Confirmations: "I've been here, it's real" ───────────────────────────

CREATE TABLE public.place_confirmations (
  destination_id uuid NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (destination_id, user_id)
);

ALTER TABLE public.place_confirmations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Confirmations are public"
  ON public.place_confirmations FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Riders confirm as themselves"
  ON public.place_confirmations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Riders take back their own confirmation"
  ON public.place_confirmations FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Only unverified places take confirmations, and not from the person who added them.
CREATE OR REPLACE FUNCTION public.guard_place_confirmation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  place record;
BEGIN
  SELECT verification, added_by INTO place FROM public.destinations WHERE id = NEW.destination_id;
  IF NOT FOUND OR place.verification <> 'community' THEN
    RAISE EXCEPTION 'Only community-added places need confirming' USING ERRCODE = '22023';
  END IF;
  IF place.added_by = NEW.user_id THEN
    RAISE EXCEPTION 'You added this place, so someone else has to confirm it' USING ERRCODE = '22023';
  END IF;
  NEW.created_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_place_confirmation
  BEFORE INSERT ON public.place_confirmations
  FOR EACH ROW EXECUTE FUNCTION public.guard_place_confirmation();

-- Keeps destinations.confirmations in sync; 3 confirmations verify the place.
-- SECURITY DEFINER: riders can't update destinations themselves.
CREATE OR REPLACE FUNCTION public.refresh_place_confirmations()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  dest uuid := coalesce(NEW.destination_id, OLD.destination_id);
  n integer;
BEGIN
  SELECT count(*) INTO n FROM public.place_confirmations WHERE destination_id = dest;
  UPDATE public.destinations
  SET confirmations = n,
      verification = CASE WHEN verification = 'community' AND n >= 3 THEN 'verified' ELSE verification END
  WHERE id = dest;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_place_confirmations() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_place_confirmation() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER refresh_place_confirmations
  AFTER INSERT OR DELETE ON public.place_confirmations
  FOR EACH ROW EXECUTE FUNCTION public.refresh_place_confirmations();
