-- Review step 5: per-user daily limits for paid edge functions, a shared cache
-- for road-scrape, and storage bucket hardening.

-- ─── 1. Per-user daily API usage ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.api_usage (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fn text NOT NULL,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, fn, day)
);
-- Service-only: RLS on with no policies, so clients can neither read nor write it.
ALTER TABLE public.api_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_usage FROM anon, authenticated;

-- Counts one call and returns true while the user is within the limit.
-- Atomic (single upsert), so parallel requests can't slip past the limit.
CREATE OR REPLACE FUNCTION public.consume_api_quota(p_user_id uuid, p_fn text, p_limit integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  INSERT INTO public.api_usage AS u (user_id, fn, day, count)
  VALUES (p_user_id, p_fn, (now() AT TIME ZONE 'utc')::date, 1)
  ON CONFLICT (user_id, fn, day) DO UPDATE SET count = u.count + 1
  RETURNING u.count INTO v_count;
  RETURN v_count <= p_limit;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_api_quota(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_api_quota(uuid, text, integer) TO service_role;

-- ─── 2. road-scrape cache (one shared row; refreshed at most every few hours) ─
CREATE TABLE IF NOT EXISTS public.road_scrape_cache (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data jsonb,
  fetched_at timestamptz,
  refreshing_at timestamptz
);
INSERT INTO public.road_scrape_cache (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.road_scrape_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.road_scrape_cache FROM anon, authenticated;

-- ─── 3. Storage buckets: size and file-type limits ──────────────────────────
UPDATE storage.buckets SET
  file_size_limit = 52428800, -- 50 MB (posts and stories can be short videos)
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif',
                             'video/mp4','video/quicktime','video/webm']
WHERE id = 'community-images';

UPDATE storage.buckets SET
  file_size_limit = 5242880, -- 5 MB
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif']
WHERE id = 'profile-images';

UPDATE storage.buckets SET
  file_size_limit = 10485760, -- 10 MB
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/heic','image/heif']
WHERE id = 'trip-diary';

UPDATE storage.buckets SET
  file_size_limit = 5242880, -- 5 MB (matches the ocr-aadhaar limit)
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','application/pdf']
WHERE id = 'permit-documents';

-- ─── 4. community-images: uploads only into your own folder ─────────────────
DROP POLICY IF EXISTS "Authenticated users can upload community images" ON storage.objects;
CREATE POLICY "Users upload community images to their own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'community-images' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ─── 5. trip-diary: private bucket; owner, or anyone for published entries ──
UPDATE storage.buckets SET public = false WHERE id = 'trip-diary';

DROP POLICY IF EXISTS "Anyone can view diary images" ON storage.objects;
CREATE POLICY "Owner or published diary images are viewable" ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'trip-diary'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1
        FROM public.trip_diary_photos p
        JOIN public.trip_diary_entries e ON e.id = p.diary_entry_id
        WHERE e.is_published = true
          AND p.image_url LIKE '%/trip-diary/' || storage.objects.name
      )
    )
  );
