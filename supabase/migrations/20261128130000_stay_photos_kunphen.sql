-- P5.7 stay photos, batch 1: Kunphen Homestay Morshing.
-- Source: photos the host sent the owner (Drive folder "Ridgeloom stay photos/Kunphen Homestay Morshing",
-- files 1.jpg and 2.jpg; 3.jpg was a Google Maps image and is not used). Re-encoded to JPEG
-- (EXIF stripped) and uploaded to listing-photos/<id>/. 1.jpg is the cover.
-- Only fills listings no host has claimed (owner_id NULL): a host's own photos win.
UPDATE public.stays
SET photos = ARRAY[
      'fe8dad9e-9ac4-594a-a0f8-975681495f0e/1.jpg',
      'fe8dad9e-9ac4-594a-a0f8-975681495f0e/2.jpg'
    ],
    image_url = 'https://kdzydvomvwttkegnpyhb.supabase.co/storage/v1/object/public/listing-photos/fe8dad9e-9ac4-594a-a0f8-975681495f0e/1.jpg'
WHERE id = 'fe8dad9e-9ac4-594a-a0f8-975681495f0e'
  AND owner_id IS NULL;
