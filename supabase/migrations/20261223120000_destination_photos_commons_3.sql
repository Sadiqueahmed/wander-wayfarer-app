-- Photos for places without one, round 2 (2026-11-25). The owner approved them.
-- Same rules as 20261222120000: self-hosted 1024px WebP with metadata stripped, CC BY,
-- image_credits aligned index-for-index with images. Only rows still without a real photo are touched.

-- Dzuleke: the valley (main) and the Khonoma–Dzuleke road, both by Nagarjun on Flickr.
UPDATE public.destinations
SET images = ARRAY['/images/destinations/dzuleke.webp', '/images/destinations/dzuleke-road.webp'],
    image_credits = '[{"author":"Nagarjun","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","sourceUrl":"https://www.flickr.com/photos/64924693@N00/51674592169"},{"author":"Nagarjun","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","sourceUrl":"https://www.flickr.com/photos/64924693@N00/51673923951"}]'::jsonb
WHERE slug = 'dzuleke'
  AND coalesce(array_length(array_remove(images, '/placeholder.svg'), 1), 0) = 0;

-- Mathanguri: the Manas River at the Assam–Bhutan border (the author's caption).
UPDATE public.destinations
SET images = ARRAY['/images/destinations/mathanguri.webp'],
    image_credits = '[{"author":"Dwimalu","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:Manas_River.jpg"}]'::jsonb
WHERE slug = 'mathanguri'
  AND coalesce(array_length(array_remove(images, '/placeholder.svg'), 1), 0) = 0;
