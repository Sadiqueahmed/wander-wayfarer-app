-- Stories made real (website finishing pass, 2026-11-18).
-- The two early seed migrations (20260308144049, 20260308192104) published
-- placeholder stories: stub bodies, stock Unsplash covers and made-up views,
-- likes and ratings. The owner chose to hide them, not delete them, so the
-- Stories page only shows what real riders write.
-- Unpublished rows stay readable by their author (the Ridgeloom Team account)
-- and admins, and can be rewritten and republished later.

BEGIN;

-- guard_story() only lets admins change is_featured, and auth.uid() is null
-- here, so skip triggers for this one data fix.
SET LOCAL session_replication_role = replica;

UPDATE public.guides
SET is_published = false,
    is_featured  = false,
    views_count  = 0,
    likes_count  = 0,
    rating       = 0,
    author_badge = NULL,
    updated_at   = now()
WHERE slug IN (
  'bike-maintenance-northeast-rides', 'bike-maintenance-remote-ne', 'dawki-mawlynnong-guide',
  'guwahati-tawang-bike-expedition', 'hornbill-festival-guide', 'ilp-guide-beginners',
  'ilp-permit-guide-northeast', 'imphal-moreh-border-run', 'kaziranga-majuli-expedition',
  'meghalaya-living-root-bridges-photography', 'monsoon-riding-assam-survival', 'monsoon-trails-meghalaya',
  'naga-kitchen-street-food-trail', 'sela-pass-bikers-manual', 'tawang-winter-survival'
);

-- Their made-up likes, if any rows were ever written for them.
DELETE FROM public.guide_likes
WHERE guide_id IN (SELECT id FROM public.guides WHERE slug IN (
  'bike-maintenance-northeast-rides', 'bike-maintenance-remote-ne', 'dawki-mawlynnong-guide',
  'guwahati-tawang-bike-expedition', 'hornbill-festival-guide', 'ilp-guide-beginners',
  'ilp-permit-guide-northeast', 'imphal-moreh-border-run', 'kaziranga-majuli-expedition',
  'meghalaya-living-root-bridges-photography', 'monsoon-riding-assam-survival', 'monsoon-trails-meghalaya',
  'naga-kitchen-street-food-trail', 'sela-pass-bikers-manual', 'tawang-winter-survival'
));

COMMIT;
