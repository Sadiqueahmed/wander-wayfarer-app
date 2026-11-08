-- P4.5 fix: owners can read their own trip-share objects.
-- Storage needs a SELECT policy for upload with upsert and for delete, so
-- without it every preview-image upload was refused and shared trips fell
-- back to the site-wide image. Public reads still go through the public URL;
-- this only lets you see your own folder through the API.
DROP POLICY IF EXISTS "Users read their own trip share images" ON storage.objects;
CREATE POLICY "Users read their own trip share images" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'trip-share' AND (storage.foldername(name))[1] = auth.uid()::text);
