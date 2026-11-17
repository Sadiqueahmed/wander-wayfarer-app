-- P5.7: admins edit any listing (PR #39), safely alongside the sheet importer.
--
-- 1. stays.admin_edited_at: set by the admin editor on save. The sheet importer
--    (scripts/import-sheet-stays.mjs) skips rows where it is set, as it already
--    skips host-claimed rows, so a fix made in /admin isn't undone by the next
--    import.
-- 2. Admin photo upload/remove policies, recreated idempotently (first added in
--    20261109220000_admin_listing_photos.sql).
-- 3. A read policy on listing-photos for the listing's host and for admins.
--    Storage's remove() needs to SELECT the object first; without this, removing
--    a photo quietly left the file in the bucket (hosts too).

ALTER TABLE public.stays ADD COLUMN IF NOT EXISTS admin_edited_at timestamptz;

DROP POLICY IF EXISTS "Admins upload listing photos" ON storage.objects;
CREATE POLICY "Admins upload listing photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'listing-photos'
    AND public.has_role(auth.uid(), 'admin'::app_role)
    AND EXISTS (SELECT 1 FROM public.stays s WHERE s.id::text = (storage.foldername(objects.name))[1])
  );

DROP POLICY IF EXISTS "Admins remove listing photos" ON storage.objects;
CREATE POLICY "Admins remove listing photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'listing-photos'
    AND public.has_role(auth.uid(), 'admin'::app_role)
  );

DROP POLICY IF EXISTS "Hosts and admins read listing photos" ON storage.objects;
CREATE POLICY "Hosts and admins read listing photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'listing-photos'
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR EXISTS (SELECT 1 FROM public.stays s WHERE s.id::text = (storage.foldername(objects.name))[1] AND s.owner_id = auth.uid())
    )
  );
