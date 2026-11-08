-- P4.5: public trip share pages (/t/<share_slug>).
--
-- A rider turns sharing on for one trip. The link shows the route, stops and
-- days, never the trip's dates, budget, travellers or fuel settings. So the
-- old "Public trips are viewable by everyone" policy (which handed the whole
-- row to anyone) goes, and the share page reads through get_shared_trip(),
-- which returns only the safe fields. No trip was public when this ran.

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS share_slug text,
  ADD COLUMN IF NOT EXISTS share_image text;

ALTER TABLE public.trips
  DROP CONSTRAINT IF EXISTS trips_share_slug_format,
  ADD CONSTRAINT trips_share_slug_format
    CHECK (share_slug IS NULL OR share_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(share_slug) BETWEEN 6 AND 80);

CREATE UNIQUE INDEX IF NOT EXISTS trips_share_slug_key ON public.trips (share_slug);

DROP POLICY IF EXISTS "Public trips are viewable by everyone" ON public.trips;

-- One shared trip, safe fields only. NULL when the slug is unknown or sharing is off.
CREATE OR REPLACE FUNCTION public.get_shared_trip(p_slug text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', t.id,
    'slug', t.share_slug,
    'title', t.title,
    'description', NULLIF(t.description, ''),
    'vehicle_type', t.vehicle_type,
    'share_image', t.share_image,
    'updated_at', t.updated_at,
    'distance_km', COALESCE((t.trip_data -> 'routeData' ->> 'distance')::float8, t.total_distance::float8),
    'duration_min', (t.trip_data -> 'routeData' ->> 'duration')::float8,
    'route', CASE WHEN jsonb_typeof(t.trip_data -> 'routeData' -> 'coordinates') = 'array'
                  THEN t.trip_data -> 'routeData' -> 'coordinates' ELSE '[]'::jsonb END,
    'stops', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'name', w ->> 'name',
               'lat', (w ->> 'lat')::float8,
               'lng', (w ->> 'lng')::float8,
               'type', w ->> 'type') ORDER BY i)
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(t.trip_data -> 'waypoints') = 'array'
                                     THEN t.trip_data -> 'waypoints' ELSE '[]'::jsonb END)
           WITH ORDINALITY AS s(w, i)
    ), '[]'::jsonb),
    -- Days without their dates or costs.
    'days', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', d ->> 'id',
               'summary', jsonb_build_object(
                 'distanceKm', COALESCE((d -> 'summary' ->> 'distanceKm')::float8, 0),
                 'durationMin', COALESCE((d -> 'summary' ->> 'durationMin')::float8, 0),
                 'estimatedCost', 0),
               'items', COALESCE((
                 SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                          'id', it ->> 'id',
                          'type', it ->> 'type',
                          'title', it ->> 'title',
                          'details', it ->> 'details',
                          'time', it ->> 'time',
                          'lat', (it ->> 'lat')::float8,
                          'lng', (it ->> 'lng')::float8,
                          'distanceKm', (it ->> 'distanceKm')::float8,
                          'durationMin', (it ->> 'durationMin')::float8)) ORDER BY j)
                 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(d -> 'items') = 'array'
                                                THEN d -> 'items' ELSE '[]'::jsonb END)
                      WITH ORDINALITY AS di(it, j)
               ), '[]'::jsonb)) ORDER BY i)
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(t.trip_data -> 'dayPlans') = 'array'
                                     THEN t.trip_data -> 'dayPlans' ELSE '[]'::jsonb END)
           WITH ORDINALITY AS dd(d, i)
    ), '[]'::jsonb),
    'author', (
      SELECT jsonb_build_object('id', p.user_id, 'name', p.full_name, 'avatar_url', p.avatar_url)
      FROM public.profiles p WHERE p.user_id = t.user_id
    )
  )
  FROM public.trips t
  WHERE t.share_slug = p_slug AND t.is_public = true
$$;

REVOKE ALL ON FUNCTION public.get_shared_trip(text) FROM public;
GRANT EXECUTE ON FUNCTION public.get_shared_trip(text) TO anon, authenticated;

-- How many trips a rider shares (the profile page count; the rows themselves stay private).
CREATE OR REPLACE FUNCTION public.shared_trip_count(p_user uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::int FROM public.trips WHERE user_id = p_user AND is_public = true AND share_slug IS NOT NULL
$$;

REVOKE ALL ON FUNCTION public.shared_trip_count(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.shared_trip_count(uuid) TO anon, authenticated;

-- Link-preview images (1200x630 JPEG), drawn in the browser when sharing is turned on.
-- Public read, so WhatsApp and other crawlers can fetch them; writes only into your own folder.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('trip-share', 'trip-share', true, 1048576, ARRAY['image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE
  SET public = true, file_size_limit = 1048576, allowed_mime_types = ARRAY['image/jpeg', 'image/png'];

DROP POLICY IF EXISTS "Users upload trip share images to their own folder" ON storage.objects;
CREATE POLICY "Users upload trip share images to their own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'trip-share' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users update their own trip share images" ON storage.objects;
CREATE POLICY "Users update their own trip share images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'trip-share' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users delete their own trip share images" ON storage.objects;
CREATE POLICY "Users delete their own trip share images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'trip-share' AND (storage.foldername(name))[1] = auth.uid()::text);
