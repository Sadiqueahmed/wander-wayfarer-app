-- P3.2: place pages get readable URLs and real reviews.
-- Checked on production 2026-11-07 (after P3.1: 49 places, no duplicate names).
--
-- 1. destinations.slug: unique, set from the name on insert (community-added
--    places in P3.3 get one automatically) and kept when a place is renamed,
--    so shared links don't break. A clashing name gets the state added.
-- 2. place_reviews: one review per person per place, tied to destination_id.
--    Replaces the old hack that stored "[Place name] text" in trip_reviews and
--    needed the reviewer to own a trip.
-- 3. destinations.rating / review_count are now kept in sync from real reviews.
-- 4. The 2 existing "[Place name]" trip reviews move across; nothing else used them.

-- ─── 1. Slugs ────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.slugify(_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT trim(both '-' from regexp_replace(lower(coalesce(_text, '')), '[^a-z0-9]+', '-', 'g'));
$$;

ALTER TABLE public.destinations ADD COLUMN IF NOT EXISTS slug text;

CREATE OR REPLACE FUNCTION public.set_destination_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  base text;
  candidate text;
  n integer := 2;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Slugs are permanent: links to a renamed place keep working.
    NEW.slug := OLD.slug;
    RETURN NEW;
  END IF;
  base := nullif(public.slugify(coalesce(NEW.slug, NEW.name)), '');
  IF base IS NULL THEN
    base := 'place';
  END IF;
  candidate := base;
  IF EXISTS (SELECT 1 FROM public.destinations WHERE slug = candidate) AND NEW.state IS NOT NULL THEN
    candidate := base || '-' || public.slugify(NEW.state);
  END IF;
  WHILE EXISTS (SELECT 1 FROM public.destinations WHERE slug = candidate) LOOP
    candidate := base || '-' || n;
    n := n + 1;
  END LOOP;
  NEW.slug := candidate;
  RETURN NEW;
END;
$$;

-- Backfill in name order so the first of any clashing pair keeps the plain slug.
DO $$
DECLARE
  r record;
  base text;
  candidate text;
  n integer;
BEGIN
  FOR r IN SELECT id, name, state FROM public.destinations WHERE slug IS NULL ORDER BY name, created_at LOOP
    base := coalesce(nullif(public.slugify(r.name), ''), 'place');
    candidate := base;
    IF EXISTS (SELECT 1 FROM public.destinations WHERE slug = candidate) AND r.state IS NOT NULL THEN
      candidate := base || '-' || public.slugify(r.state);
    END IF;
    n := 2;
    WHILE EXISTS (SELECT 1 FROM public.destinations WHERE slug = candidate) LOOP
      candidate := base || '-' || n;
      n := n + 1;
    END LOOP;
    UPDATE public.destinations SET slug = candidate WHERE id = r.id;
  END LOOP;
END;
$$;

ALTER TABLE public.destinations ALTER COLUMN slug SET NOT NULL;
ALTER TABLE public.destinations ADD CONSTRAINT destinations_slug_key UNIQUE (slug);
ALTER TABLE public.destinations ADD CONSTRAINT destinations_slug_format
  CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

DROP TRIGGER IF EXISTS set_destination_slug ON public.destinations;
CREATE TRIGGER set_destination_slug
  BEFORE INSERT OR UPDATE OF slug ON public.destinations
  FOR EACH ROW EXECUTE FUNCTION public.set_destination_slug();

-- ─── 2. place_reviews ────────────────────────────────────────────────────────

CREATE TABLE public.place_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_id uuid NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  -- References profiles so the API can embed the reviewer's name and avatar.
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text CHECK (body IS NULL OR char_length(body) BETWEEN 1 AND 2000),
  -- First day of the month the reviewer visited, if they said.
  visited_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT place_reviews_one_per_person UNIQUE (destination_id, user_id)
);

CREATE INDEX place_reviews_destination_created_idx
  ON public.place_reviews (destination_id, created_at DESC);

ALTER TABLE public.place_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Place reviews are public"
  ON public.place_reviews FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Signed-in users add their own review"
  ON public.place_reviews FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users edit their own review"
  ON public.place_reviews FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users or admins delete a review"
  ON public.place_reviews FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

-- On edit, the place, the author and the creation time stay as they were.
CREATE OR REPLACE FUNCTION public.protect_place_review()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.destination_id := OLD.destination_id;
  NEW.user_id := OLD.user_id;
  NEW.created_at := OLD.created_at;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER protect_place_review
  BEFORE UPDATE ON public.place_reviews
  FOR EACH ROW EXECUTE FUNCTION public.protect_place_review();

-- ─── 3. Ratings from real reviews ────────────────────────────────────────────
-- SECURITY DEFINER: reviewers can't update destinations themselves.

CREATE OR REPLACE FUNCTION public.refresh_destination_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  dest uuid := coalesce(NEW.destination_id, OLD.destination_id);
BEGIN
  UPDATE public.destinations d
  SET rating = s.avg_rating,
      review_count = s.n
  FROM (
    SELECT round(avg(rating)::numeric, 1) AS avg_rating, count(*)::integer AS n
    FROM public.place_reviews
    WHERE destination_id = dest
  ) s
  WHERE d.id = dest;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_destination_rating() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER refresh_destination_rating
  AFTER INSERT OR UPDATE OF rating OR DELETE ON public.place_reviews
  FOR EACH ROW EXECUTE FUNCTION public.refresh_destination_rating();

-- ─── 4. Move the old "[Place name] text" trip reviews ────────────────────────

INSERT INTO public.place_reviews (destination_id, user_id, rating, body, created_at, updated_at)
SELECT DISTINCT ON (d.id, tr.user_id)
  d.id,
  tr.user_id,
  tr.rating,
  nullif(trim(regexp_replace(tr.review_text, '^\[[^\]]*\]\s*', '')), ''),
  tr.created_at,
  tr.created_at
FROM public.trip_reviews tr
JOIN public.destinations d ON tr.review_text LIKE '[' || d.name || ']%'
JOIN public.profiles p ON p.user_id = tr.user_id
WHERE tr.rating BETWEEN 1 AND 5
ORDER BY d.id, tr.user_id, tr.created_at DESC
ON CONFLICT (destination_id, user_id) DO NOTHING;

DELETE FROM public.trip_reviews tr
USING public.destinations d
WHERE tr.review_text LIKE '[' || d.name || ']%';
