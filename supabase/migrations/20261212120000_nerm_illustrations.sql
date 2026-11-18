-- NERM 2026: AI-generated illustrations (made by the owner, no text or
-- NERM branding), labelled "AI illustration" everywhere they show, until real
-- photos arrive (organisers with permission, riders' own). The credit keeps
-- the usual shape so northeast_events_image_credited holds; the app reads
-- license = 'AI illustration' and shows the chip and "not a real photo".
-- Apply AFTER the PR is deployed: the paths are site files.
-- Bundled copy: src/data/festivalPhotos.ts ("nerm-2026").
UPDATE public.northeast_events SET
  gallery = '[{"src": "/images/festivals/nerm-2026/a1.webp", "caption": "Illustration: riders on a Sikkim hill road, prayer flags and snow peaks", "credit": {"author": "Ridgeloom", "license": "AI illustration", "licenseUrl": "", "sourceUrl": ""}}, {"src": "/images/festivals/nerm-2026/a2.webp", "caption": "Illustration: the morning setup, loading up on a misty roadside", "credit": {"author": "Ridgeloom", "license": "AI illustration", "licenseUrl": "", "sourceUrl": ""}}, {"src": "/images/festivals/nerm-2026/a3.webp", "caption": "Illustration: a convoy on the bend below the snow peaks", "credit": {"author": "Ridgeloom", "license": "AI illustration", "licenseUrl": "", "sourceUrl": ""}}, {"src": "/images/festivals/nerm-2026/a4.webp", "caption": "Illustration: bikes lined up above a valley of cloud", "credit": {"author": "Ridgeloom", "license": "AI illustration", "licenseUrl": "", "sourceUrl": ""}}]'::jsonb,
  image_url = '/images/festivals/nerm-2026/a1.webp',
  image_credit = '{"author": "Ridgeloom", "license": "AI illustration", "licenseUrl": "", "sourceUrl": ""}'::jsonb
WHERE slug = 'nerm-2026';
