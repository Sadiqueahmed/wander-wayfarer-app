-- NERM 2026: AI-generated illustrations (made by the owner, no text or
-- NERM branding), labelled "AI illustration" everywhere they show, until real
-- photos arrive (organisers with permission, riders' own). The credit keeps
-- the usual shape so northeast_events_image_credited holds; the app reads
-- license = 'AI illustration' and shows the chip and "not a real photo".
-- Apply AFTER the PR is deployed: the paths are site files.
-- Bundled copy: src/data/festivalPhotos.ts ("nerm-2026"). The "Before you ride"
-- card pictures (a2, a3, a4, a7) live in src/data/nerm.ts, not here.
UPDATE public.northeast_events SET
  gallery = '[{"src": "/images/festivals/nerm-2026/a1.webp", "caption": "Illustration: riders on a Sikkim hill road, prayer flags and snow peaks", "credit": {"author": "Ridgeloom", "license": "AI illustration", "licenseUrl": "", "sourceUrl": ""}}, {"src": "/images/festivals/nerm-2026/a5.webp", "caption": "Illustration: riders gathered on a hilltop at dusk", "credit": {"author": "Ridgeloom", "license": "AI illustration", "licenseUrl": "", "sourceUrl": ""}}, {"src": "/images/festivals/nerm-2026/a6.webp", "caption": "Illustration: riders between the food stalls at the venue", "credit": {"author": "Ridgeloom", "license": "AI illustration", "licenseUrl": "", "sourceUrl": ""}}]'::jsonb,
  image_url = '/images/festivals/nerm-2026/a1.webp',
  image_credit = '{"author": "Ridgeloom", "license": "AI illustration", "licenseUrl": "", "sourceUrl": ""}'::jsonb
WHERE slug = 'nerm-2026';
