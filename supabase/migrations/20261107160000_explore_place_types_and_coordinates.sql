-- P3.1: make destinations fit for the Explore map and filters.
-- Checked on production 2026-11-07 (51 rows, 8 with coordinates).
--
-- 1. Two rows that aren't places are removed (nothing references destinations by id):
--    Ziro Valley (8c052415-e615-4b40-a91a-13561b0a6e23): duplicate Ziro Valley row (called it a World Heritage Site)
--    Hornbill Festival (aa6ef182-fce8-43bb-b1b4-0cc950cebe16): Hornbill Festival is an event; it is in northeast_events
-- 2. rating / review_count were seed numbers with no reviews behind them, so they are cleared.
--    Real ratings come from real reviews (P3.2).
-- 3. category moves from 5 broad buckets to a place type the Explore filter uses.
-- 4. 42 places get coordinates. Sources per row: OpenStreetMap (Nominatim), Wikipedia
--    coordinates, or a Mapbox POI, each reverse-checked to the stated state and district.
--    Mt Sielkal Peak is left without a pin: the only match lies in Dima Hasao, Assam,
--    not Tamenglong, Manipur, so it needs a human check.
-- 5. District names corrected where the source showed the current district (Kiphire,
--    Meluri, Shi Yomi, Eastern West Khasi Hills, West Khasi Hills).

DELETE FROM public.destinations WHERE id IN ('8c052415-e615-4b40-a91a-13561b0a6e23', 'aa6ef182-fce8-43bb-b1b4-0cc950cebe16');

UPDATE public.destinations SET rating = NULL, review_count = 0;

ALTER TABLE public.destinations DROP CONSTRAINT IF EXISTS destinations_category_check;

UPDATE public.destinations SET category = 'town', coordinates = point(95.9045, 28.7969) WHERE id = '97a18f4c-7176-4512-a3cf-29f84e6b7729'; -- Anini [osm]
UPDATE public.destinations SET category = 'town', coordinates = point(92.4207, 27.2644) WHERE id = '63ca3f1f-f59c-4a22-9ac0-894cb12e77fe'; -- Bomdila [osm]
UPDATE public.destinations SET category = 'village', coordinates = point(95.6158, 28.2689) WHERE id = 'bd563be7-677c-47f2-ac14-2f9304d8557e'; -- Dambuk [osm]
UPDATE public.destinations SET category = 'valley', coordinates = point(92.2412, 27.3601) WHERE id = '65748979-1b49-4595-a03a-53950fd8a4e2'; -- Dirang [osm]
UPDATE public.destinations SET category = 'waterfall', coordinates = point(91.9841, 27.5895) WHERE id = '79fcdd6f-2473-409f-8cee-1e35927a917f'; -- Jung Nuranang Falls [wikipedia]
UPDATE public.destinations SET category = 'pass', coordinates = point(95.9253, 28.242) WHERE id = '3ce6796c-6033-44ab-8bd1-b87391e63fe8'; -- Mayudia Pass [mapbox poi]
UPDATE public.destinations SET category = 'valley', coordinates = point(94.1336, 28.5987), location = 'Shi Yomi, Arunachal Pradesh' WHERE id = '16883e18-b731-461e-ad37-b8f1a9678f18'; -- Mechuka [osm]
UPDATE public.destinations SET category = 'town', coordinates = point(95.3325, 28.059) WHERE id = 'b195d30b-b34c-4f4c-8965-4032b1b9f906'; -- Pasighat [osm]
UPDATE public.destinations SET category = 'monastery' WHERE id = '66cd9e1e-a307-4c41-b84c-9c73720e2f30'; -- Tawang Monastery
UPDATE public.destinations SET category = 'valley', coordinates = point(91.7301, 27.7107) WHERE id = '2d5739ba-1ad2-4885-b52d-a3a04f7b348d'; -- Zemithang [osm]
UPDATE public.destinations SET category = 'valley', coordinates = point(93.8161, 27.5417) WHERE id = '677f8b75-a716-472c-b326-f70c1f145237'; -- Ziro Valley [wikipedia]
UPDATE public.destinations SET category = 'river', coordinates = point(92.1147, 26.8903) WHERE id = 'd17b7cda-3565-430c-a107-3b823074ae9e'; -- Bhairabkunda [osm]
UPDATE public.destinations SET category = 'park' WHERE id = 'e7a74bad-dd2b-4f59-81ef-a9b041b571b0'; -- Kaziranga National Park
UPDATE public.destinations SET category = 'island' WHERE id = 'fca70a52-ce6c-414b-b8a2-25a159896f31'; -- Majuli Island
UPDATE public.destinations SET category = 'park', coordinates = point(90.9573, 26.7823), location = 'Manas National Park, Baksa, Assam' WHERE id = '8988790e-2bef-47bf-abfc-bf697c015cea'; -- Mathanguri [mapbox poi]
UPDATE public.destinations SET category = 'lake', coordinates = point(93.8132, 24.5584) WHERE id = 'a27e9b96-8aeb-4f47-9d86-4bbb6769cdec'; -- Loktak Lake [osm]
UPDATE public.destinations SET category = 'trek' WHERE id = 'f4908f9e-0798-42f7-b59f-79ecf08ee5a1'; -- Mt Sielkal Peak
UPDATE public.destinations SET category = 'town', coordinates = point(94.3611, 25.0979) WHERE id = 'c5f147bb-332d-4243-8dfb-ad11eef231e6'; -- Ukhrul [osm]
UPDATE public.destinations SET category = 'cave', coordinates = point(91.727, 25.3034) WHERE id = '9f784ea0-1125-43b2-bac5-f65879ff8653'; -- Arwah Cave [osm]
UPDATE public.destinations SET category = 'trek', coordinates = point(91.756, 25.4343) WHERE id = 'f8bc75c8-6f26-421f-b26f-fd8bcf672f98'; -- David Scott Trail [osm]
UPDATE public.destinations SET category = 'trek', coordinates = point(91.6714, 25.251) WHERE id = '034c42ea-d401-4c68-ae96-e53a5ff1f8f6'; -- Double Decker Living Root Bridge [osm (Nongriat)]
UPDATE public.destinations SET category = 'village', coordinates = point(91.822, 25.329) WHERE id = '4b48dd3f-52f5-4376-8daf-2740c93c7070'; -- Kongthong Singing Village [osm]
UPDATE public.destinations SET category = 'viewpoint', coordinates = point(91.5583, 25.6035), location = 'Eastern West Khasi Hills, Meghalaya' WHERE id = 'e02aaa08-360f-4931-88c1-9bf486617a94'; -- Kyllang Rock [mapbox poi]
UPDATE public.destinations SET category = 'waterfall', coordinates = point(91.7167, 25.2275) WHERE id = '1f8f208d-984a-4610-b5e4-9885befcb5b4'; -- Kynrem Falls [osm]
UPDATE public.destinations SET category = 'trek' WHERE id = '876d01b9-0b49-406a-9884-5b5330129eac'; -- Living Root Bridges
UPDATE public.destinations SET category = 'village' WHERE id = '995703af-d38a-47fa-bcc0-17c80af43865'; -- Mawlynnong Village
UPDATE public.destinations SET category = 'village', coordinates = point(91.4532, 25.5461), location = 'Eastern West Khasi Hills, Meghalaya' WHERE id = '5269cefd-724a-4924-a65b-0acac25efbcc'; -- Mawphanlur [osm]
UPDATE public.destinations SET category = 'heritage', coordinates = point(91.7432, 25.4425) WHERE id = '124705b5-bcbc-46f2-aa81-d6f2263d75b8'; -- Mawphlang Sacred Forest [osm]
UPDATE public.destinations SET category = 'trek', coordinates = point(91.8502, 25.3467) WHERE id = '320388da-4997-46db-983b-74ff7be0695d'; -- Mawryngkhang Trek [osm (Wahkhen trailhead)]
UPDATE public.destinations SET category = 'waterfall', coordinates = point(91.6866, 25.2757) WHERE id = '52970f28-1c54-41ab-a2c3-06e8dc5ddeae'; -- NohKaLikai Falls [osm]
UPDATE public.destinations SET category = 'island', coordinates = point(91.253, 25.4414), location = 'Nongstoin, West Khasi Hills, Meghalaya' WHERE id = '0b78ef04-3e31-452f-95c5-3733edbb78c5'; -- Nongkhnum Island [mapbox poi]
UPDATE public.destinations SET category = 'viewpoint' WHERE id = '48b66bdc-bdb5-45e0-9e61-6fcd31ab14e8'; -- Shillong Peak
UPDATE public.destinations SET category = 'river', coordinates = point(90.5393, 25.3755) WHERE id = 'da0bb1d4-ecb7-443b-add2-495817243e7f'; -- Wari Chora [osm]
UPDATE public.destinations SET category = 'waterfall', coordinates = point(91.6782, 25.2916) WHERE id = '1c210092-f7c7-4039-8a65-71a1dd3e7a1c'; -- Wei Sawdong Falls [osm]
UPDATE public.destinations SET category = 'viewpoint', coordinates = point(92.7353, 23.7538) WHERE id = '2497caa1-59fa-4c91-ba79-3380e31855be'; -- Aizawl Peak Skywalk [mapbox poi]
UPDATE public.destinations SET category = 'village', coordinates = point(93.8586, 25.5742) WHERE id = 'e3f87bc8-9419-4402-8323-9ba76c216d05'; -- Benreu Tourist Village [osm]
UPDATE public.destinations SET category = 'village', coordinates = point(93.9557, 25.6206) WHERE id = 'c373f083-1f77-45e3-9053-b271c9d6d734'; -- Dzuleke [osm]
UPDATE public.destinations SET category = 'village', coordinates = point(94.022, 25.6543) WHERE id = '375ab9fe-2711-437d-8557-a9b68d947d28'; -- Khonoma [osm]
UPDATE public.destinations SET category = 'village', coordinates = point(95.2197, 26.6611) WHERE id = 'c9011a51-8fdd-4718-b6d2-bf2763de75f5'; -- Longwa Village [osm (chief house)]
UPDATE public.destinations SET category = 'trek', coordinates = point(95.037, 25.7404), location = 'Kiphire, Nagaland' WHERE id = '8ae7b8e8-4b79-4c79-a51a-ecb10ce04170'; -- Saramati Peak [mapbox poi]
UPDATE public.destinations SET category = 'lake', coordinates = point(94.7925, 25.5944), location = 'Meluri, Nagaland' WHERE id = '21d73ae9-eaed-4c1b-bae5-61eb0dee1d9b'; -- Shilloi Lake [osm]
UPDATE public.destinations SET category = 'lake', coordinates = point(88.7107, 28.0271) WHERE id = '5191e4b1-1ba7-41e4-95e0-77773366fe7a'; -- Gurudongmar Lake [osm]
UPDATE public.destinations SET category = 'village', coordinates = point(88.5495, 27.7306) WHERE id = '00c981d7-4679-40ac-b948-c3c8132fd08d'; -- Lachen [osm]
UPDATE public.destinations SET category = 'pass', coordinates = point(88.8309, 27.3868) WHERE id = 'd01166ec-7bb1-497c-91e7-dc781370712a'; -- Nathula Pass [osm]
UPDATE public.destinations SET category = 'town', coordinates = point(88.2357, 27.3004) WHERE id = '8bf6dbc6-ead0-4b9a-8bd8-d7b2f6dabb2b'; -- Pelling [osm]
UPDATE public.destinations SET category = 'town', coordinates = point(88.3645, 27.3051) WHERE id = 'c9e58d38-3026-41cb-9825-54dbb2fbedf3'; -- Ravangla [osm]
UPDATE public.destinations SET category = 'lake', coordinates = point(88.762, 27.3745) WHERE id = 'a968803d-f577-4496-bee2-271888f0ab34'; -- Tsomgo Lake [osm]
UPDATE public.destinations SET category = 'heritage', coordinates = point(91.315, 23.5069) WHERE id = '5c88ec89-d4a8-4e2b-9c33-23e323a2d0d0'; -- Neermahal [osm]
UPDATE public.destinations SET category = 'heritage', coordinates = point(91.2828, 23.837) WHERE id = '0cd5113b-ee0a-4d42-8588-e95c12ff6643'; -- Ujjayanta Palace [osm]

-- Ziro keeps the better facts from the removed duplicate.
UPDATE public.destinations
SET best_time = 'Mar-May, Sep-Nov',
    highlights = ARRAY['Apatani tribe', 'Ziro Music Festival', 'Pine groves', 'Rice terraces']
WHERE id = '677f8b75-a716-472c-b326-f70c1f145237';

-- Lake Shilloi is Nagaland's largest natural lake (Wikipedia: Lake Shilloi); the old text credited it to the Lotha Naga.
UPDATE public.destinations
SET description = 'The largest natural lake in Nagaland, in a valley ringed by pine forest'
WHERE id = '21d73ae9-eaed-4c1b-bae5-61eb0dee1d9b';

ALTER TABLE public.destinations ALTER COLUMN rating DROP DEFAULT;
ALTER TABLE public.destinations ADD CONSTRAINT destinations_category_check CHECK (category IN (
  'town', 'village', 'valley', 'pass', 'lake', 'waterfall', 'trek', 'viewpoint',
  'monastery', 'park', 'heritage', 'island', 'cave', 'river', 'campsite'
));
