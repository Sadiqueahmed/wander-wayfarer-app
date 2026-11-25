-- Photos for three destinations that had none (2026-11-25), from Wikimedia Commons.
-- The owner approved them from the review sheet. Same rules as 20261106120000_destination_photos.sql:
-- self-hosted 1024px WebP with metadata stripped, CC BY / CC BY-SA, and image_credits
-- aligned index-for-index with images (shown with PhotoCredit).
-- Only rows that still have no real photo are touched, so a photo added since is never overwritten.

UPDATE public.destinations
SET images = ARRAY['/images/destinations/dambuk.webp'],
    image_credits = '[{"author":"Jyoti Chiring","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:River_of_Arunachal_Pradesh.jpg"}]'::jsonb
WHERE slug = 'dambuk'
  AND coalesce(array_length(array_remove(images, '/placeholder.svg'), 1), 0) = 0;

-- Weinia Falls at Nongkhnum (the author's caption), not the whole island.
UPDATE public.destinations
SET images = ARRAY['/images/destinations/nongkhnum-island.webp'],
    image_credits = '[{"author":"Gitartha.bordoloi","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:Weinia_falls,_Meghalaya_with_the_bridge_and_viewing_platform.jpg"}]'::jsonb
WHERE slug = 'nongkhnum-island'
  AND coalesce(array_length(array_remove(images, '/placeholder.svg'), 1), 0) = 0;

-- A still from the author's video of the canyon.
UPDATE public.destinations
SET images = ARRAY['/images/destinations/wari-chora.webp'],
    image_credits = '[{"author":"Wann Majaw (video still)","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:Wari_Chora.webm"}]'::jsonb
WHERE slug = 'wari-chora'
  AND coalesce(array_length(array_remove(images, '/placeholder.svg'), 1), 0) = 0;
