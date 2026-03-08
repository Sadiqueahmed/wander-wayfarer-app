
-- Drop and recreate the UPDATE policy for profile-images with proper with_check
DROP POLICY IF EXISTS "Users can update their own profile images" ON storage.objects;

CREATE POLICY "Users can update their own profile images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'profile-images'
  AND (storage.foldername(name))[1] = (auth.uid())::text
)
WITH CHECK (
  bucket_id = 'profile-images'
  AND (storage.foldername(name))[1] = (auth.uid())::text
);
