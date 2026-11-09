-- P5.7: admins edit any listing from the admin page (seeded stays have no
-- host yet), so they also need to add and remove its photos. Same folder rule
-- as hosts: <listing id>/<file>, and the listing must exist.
-- The stays row itself is already covered ("Admins manage stays"; the host
-- guard trigger skips admins).

CREATE POLICY "Admins upload listing photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'listing-photos'
    AND public.has_role(auth.uid(), 'admin'::app_role)
    AND EXISTS (SELECT 1 FROM public.stays s WHERE s.id::text = (storage.foldername(objects.name))[1])
  );

CREATE POLICY "Admins remove listing photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'listing-photos'
    AND public.has_role(auth.uid(), 'admin'::app_role)
  );
