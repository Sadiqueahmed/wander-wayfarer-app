-- R1.45b-1b: a public bucket for our own place photos (cafes first), so new
-- places can go live without waiting for a website deploy. Anyone can read;
-- only admins upload, replace or remove. Additive.
-- Apply with `db query` (see the migration-history note), never `db push`.

BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('place-photos', 'place-photos', true, 2097152, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Admins upload place photos" ON storage.objects;
CREATE POLICY "Admins upload place photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'place-photos' AND public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins update place photos" ON storage.objects;
CREATE POLICY "Admins update place photos" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'place-photos' AND public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins remove place photos" ON storage.objects;
CREATE POLICY "Admins remove place photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'place-photos' AND public.has_role(auth.uid(), 'admin'::app_role));

COMMIT;
