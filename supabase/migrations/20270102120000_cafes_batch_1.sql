-- R1.45b-1: the first real cafes, and "Checked by Ridgeloom".
--
-- 1. cafe_details.confirmed_by says who last said a cafe is open:
--    'rider' (a "Still open?" answer) or 'team' (we checked it: the owner
--    spoke to each cafe on 2026-12-18, when they agreed to be listed).
--    Riders see "Checked by Ridgeloom · Dec 2026" for 'team'. A rider's
--    "open" answer takes over and sets it back to 'rider'.
-- 2. The first batch of real cafes, each with a cafe_details row.
--    Photos: a free-licence photo of the cafe where one exists; otherwise a
--    free-licence photo of the area it sits in, with a `caption` in its credit
--    ("Zemithang valley"), which the app shows with an "Area photo" chip so
--    riders never take it for the cafe. The cafes' own photos replace these
--    as they come in. Unknown hours or parking stay NULL, never guessed.
--
-- Facts and pins (pins from OpenStreetMap / Nominatim, 2026-12-18):
--   ML 05 Cafe        hotelpolotowers.com/our-cafes/ml-05.html, wanderon.in/blogs/cafes-in-shillong, eazydiner.com (10 am–8 pm)
--   Dylan's Café      wanderon.in, trip101.com, trip.com (opens 11:30; closing time varies by source, left out)
--   Border Brew Café  thenewsmill.com 2026-03 (opened Mar 2026, Army bridge, Monpa women), arunachalgovernor.gov.in 2026-04
--   Dharma Coffee House  slurrp.com, curlytales.com, wanderon.in (9 am–5 pm, the earliest closing quoted)
--   Été Coffee Roasters  yappe.in (HQ, Billy Graham Rd: 10 am–6 pm, closed Sun), easternmirrornagaland.com (since 2016)
--   Cafe 13K          onmanorama.com 2026-05-12, theprint.in (women-run, Army-backed, ~13,000 ft); pin = the shrine it stands beside
--   Hilltop Cafe      makemytrip.com tripideas; pin = Bomdila's Hill-Top neighbourhood (OSM)
--
-- Depends on 20261231120000_cafe_stops.sql (cafe_details, apply_cafe_report).
-- Additive. Photos live in the public `place-photos` bucket (R1.45b-1b,
-- 20270107120000), so this no longer waits for a website deploy: apply the
-- bucket migration, upload public/images/places/cafes/*.webp to
-- place-photos/cafes/, then this, with `db query` (see the migration-history
-- note), never `db push`.

BEGIN;

-- ─── 1. Who confirmed it ─────────────────────────────────────────────────────

ALTER TABLE public.cafe_details
  ADD COLUMN IF NOT EXISTS confirmed_by text NOT NULL DEFAULT 'rider';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cafe_details_confirmed_by_check') THEN
    ALTER TABLE public.cafe_details
      ADD CONSTRAINT cafe_details_confirmed_by_check CHECK (confirmed_by IN ('rider', 'team'));
  END IF;
END $$;

-- Copied from 20261231120000_cafe_stops.sql; only the "open" branch changed:
-- a rider's answer is now the latest word, so it says 'rider'.
CREATE OR REPLACE FUNCTION public.apply_cafe_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.answer = 'open' THEN
    INSERT INTO public.cafe_details (destination_id, status, last_confirmed_at, confirmed_by, updated_at)
    VALUES (NEW.destination_id, 'open', NEW.created_at, 'rider', now())
    ON CONFLICT (destination_id) DO UPDATE
      SET status = 'open', last_confirmed_at = EXCLUDED.last_confirmed_at, confirmed_by = 'rider', updated_at = now()
      WHERE cafe_details.status <> 'closed_for_good';
  ELSIF NEW.answer = 'closed_for_now' THEN
    INSERT INTO public.cafe_details (destination_id, status, updated_at)
    VALUES (NEW.destination_id, 'closed_for_now', now())
    ON CONFLICT (destination_id) DO UPDATE
      SET status = 'closed_for_now', updated_at = now()
      WHERE cafe_details.status <> 'closed_for_good';
  END IF;
  -- 'closed_for_good' waits for an admin (Admin → Places → Cafe reports).
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_cafe_report() FROM PUBLIC, anon, authenticated;

-- ─── 2. The cafes ───────────────────────────────────────────────────────────

CREATE TEMP TABLE batch_cafes (
  name text, description text, location text, state text, lng double precision, lat double precision,
  image text, credit jsonb,
  opens_at time, closes_at time, closed_day text, bike_parking text, road_note text
) ON COMMIT DROP;

INSERT INTO batch_cafes VALUES
('ML 05 Cafe',
 'Biker-garage cafe in the Horti Hub compound at 5th Mile, Upper Shillong, on the road to Sohra. Outdoor seats look out over the East Khasi Hills.',
 '5th Mile, Upper Shillong, East Khasi Hills', 'Meghalaya', 91.83801, 25.54476,
 'https://kdzydvomvwttkegnpyhb.supabase.co/storage/v1/object/public/place-photos/cafes/ml-05-cafe.webp',
 '{"author":"Arindambasu2","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:Elephant_Falls_at_Shillong.jpg","caption":"Elephant Falls, 2 km away"}',
 '10:00', '20:00', NULL, NULL, 'On NH106 towards Sohra, by the Elephant Falls turn.'),

('Dylan''s Café',
 'A Bob Dylan–themed cafe that has been a Shillong favourite for years: music on every wall and a long comfort-food menu.',
 'Dhankheti, Shillong, East Khasi Hills', 'Meghalaya', 91.89452, 25.56617,
 'https://kdzydvomvwttkegnpyhb.supabase.co/storage/v1/object/public/place-photos/cafes/dylans-cafe.webp',
 '{"author":"ANKAN","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:Shillong_City_View.jpg","caption":"Shillong"}',
 '11:30', NULL, NULL, NULL, NULL),

('Border Brew Café',
 'Cafe on an old Army Bailey bridge over the Nyamjang Chu, run by Monpa women from Zemithang. Opened in March 2026, near the end of the road past Tawang.',
 'Nyamjang Chu bridge, Zemithang, Tawang district', 'Arunachal Pradesh', 91.72180, 27.63423,
 'https://kdzydvomvwttkegnpyhb.supabase.co/storage/v1/object/public/place-photos/cafes/border-brew-cafe.webp',
 '{"author":"Kingshuk Mondal","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:View_of_Zemithang_Valley_from_above,_Tawang,_Arunachal_Pradesh,_India.jpg","caption":"Zemithang valley"}',
 NULL, NULL, NULL, NULL, 'About 90 km past Tawang.'),

('Dharma Coffee House',
 'Coffee house and small library in Tawang''s old market, a warm stop after the climb over Sela.',
 'AIR Gompa Road, Old Market, Tawang', 'Arunachal Pradesh', 91.86108, 27.59422,
 'https://kdzydvomvwttkegnpyhb.supabase.co/storage/v1/object/public/place-photos/cafes/dharma-coffee-house.webp',
 '{"author":"Rumelade","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:TawangMonastery.jpg","caption":"Tawang Monastery"}',
 '09:00', '17:00', NULL, NULL, NULL),

('Été Coffee Roasters',
 'Kohima''s own roastery, pouring Naga-grown coffee since 2016. This is the headquarters cafe on Billy Graham Road.',
 'Billy Graham Road, Kohima', 'Nagaland', 94.11089, 25.68789,
 'https://kdzydvomvwttkegnpyhb.supabase.co/storage/v1/object/public/place-photos/cafes/ete-coffee-roasters.webp',
 '{"author":"Dameswu","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:Early_Dawn_of_Kohima_Town.JPG","caption":"Kohima at dawn"}',
 '10:00', '18:00', 'sun', NULL, NULL),

('Cafe 13K',
 'Women-run cafe at about 13,000 ft beside the Baba Harbhajan Singh shrine. Momos, Maggi, hot drinks and shya phaley, with Kanchenjunga on a clear day.',
 'Baba Harbhajan Singh shrine, East Sikkim', 'Sikkim', 88.83789, 27.36588,
 'https://kdzydvomvwttkegnpyhb.supabase.co/storage/v1/object/public/place-photos/cafes/cafe-13k.webp',
 '{"author":"Indrajit Das","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:Baba_Mandir_-_View_Outside.jpg","caption":"Baba Harbhajan Singh shrine"}',
 NULL, NULL, NULL, NULL, 'Permit area on the Nathu La road: carry your permit.'),

('Hilltop Cafe',
 'Cafe on the hilltop above Bomdila with views over the town, the halfway stop on the ride to Tawang.',
 'Hill-Top, Bomdila, West Kameng', 'Arunachal Pradesh', 92.42112, 27.26413,
 'https://kdzydvomvwttkegnpyhb.supabase.co/storage/v1/object/public/place-photos/cafes/hilltop-cafe-bomdila.webp',
 '{"author":"Rohit Sharma","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","sourceUrl":"https://commons.wikimedia.org/wiki/File:Bomdila_monastery.jpg","caption":"Bomdila monastery"}',
 NULL, NULL, NULL, NULL, NULL);

-- Places: verified, never duplicated (a rerun or an existing cafe of the same name is skipped).
INSERT INTO public.destinations (name, description, location, state, category, coordinates, images, image_credits, verification, verified_at, is_featured)
SELECT b.name, b.description, b.location, b.state, 'cafe', point(b.lng, b.lat), ARRAY[b.image], jsonb_build_array(b.credit), 'verified', now(), false
FROM batch_cafes b
WHERE NOT EXISTS (
  SELECT 1 FROM public.destinations d WHERE d.category = 'cafe' AND lower(d.name) = lower(b.name)
);

-- Details: checked by our team today. An existing row (a rider already answered) is left alone.
INSERT INTO public.cafe_details (destination_id, opens_at, closes_at, closed_day, bike_parking, road_note, status, last_confirmed_at, confirmed_by, updated_at)
SELECT d.id, b.opens_at, b.closes_at, b.closed_day, b.bike_parking, b.road_note, 'open', '2026-12-18T12:00:00+05:30', 'team', now()
FROM batch_cafes b
JOIN public.destinations d ON d.category = 'cafe' AND lower(d.name) = lower(b.name)
ON CONFLICT (destination_id) DO NOTHING;

COMMIT;
