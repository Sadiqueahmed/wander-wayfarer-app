-- Photos for places without one, round 3 (2026-11-25). The owner approved them.
-- Same rules as 20261222120000: self-hosted 1024px WebP with metadata stripped,
-- image_credits aligned index-for-index with images. Only rows still without a real photo get a photo.

-- Longwa: a Konyak elder in Longwa village, by Avantikac98 on Commons.
UPDATE public.destinations
SET images = ARRAY['/images/destinations/longwa.webp'],
    image_credits = '[{"author":"Avantikac98","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:A_headhunter_in_longwa_village,_nagaland.jpg"}]'::jsonb
WHERE slug = 'longwa-village'
  AND coalesce(array_length(array_remove(images, '/placeholder.svg'), 1), 0) = 0;

-- Mt Sielkal: the seed data put it in Tamenglong, Manipur as "the highest trek in Manipur".
-- Every source places Sielkal (also called Tumjang Peak) on the Borail range in
-- Dima Hasao, Assam, near the Manipur border (flagged in 20261107160000; the owner
-- approved the move 2026-11-25). It stays without a map pin: no source gives the
-- peak's coordinates.
UPDATE public.destinations
SET description = 'A Borail range trek in Dima Hasao, near the Manipur border',
    location = 'Dima Hasao, Assam',
    state = 'Assam',
    highlights = '{"Borail range","Hill views over Dima Hasao"}'
WHERE slug = 'mt-sielkal-peak'
  AND state = 'Manipur';

-- The photo: looking down from the top of Tumjang, CC0, by Dhiraj09780.
UPDATE public.destinations
SET images = ARRAY['/images/destinations/sielkal.webp'],
    image_credits = '[{"author":"Dhiraj09780","license":"CC0 1.0","licenseUrl":"https://creativecommons.org/publicdomain/zero/1.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:Tumjang.jpg"}]'::jsonb
WHERE slug = 'mt-sielkal-peak'
  AND coalesce(array_length(array_remove(images, '/placeholder.svg'), 1), 0) = 0;
