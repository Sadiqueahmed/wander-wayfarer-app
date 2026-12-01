-- Sunrise Festival at Dong (Anjaw, Arunachal), 30 Dec 2026 – 1 Jan 2027.
-- Dates confirmed by sunrisefestival.in and the Sentinel (Assam), 2026-12-02.
-- Text first: no photos yet (they follow after a review sheet), so this
-- doesn't depend on any deployed files and can be applied right after merge.
-- Keep in sync with src/data/northeastEvents.ts.
BEGIN;

INSERT INTO public.northeast_events (slug, name, edition_year, start_date, end_date, date_status, source_url, state, venue, plan_destination, latitude, longitude, match_radius_km, community, summary, travel_notes, ticket_url, image_url, image_credit, gallery, crafts) VALUES
  ('dong-sunrise-2026', 'Sunrise Festival, Dong', 2026, '2026-12-30', '2027-01-01', 'confirmed', 'https://sunrisefestival.in/', 'Arunachal Pradesh', 'Dong Valley, about 7 km from Walong, Anjaw district', 'Walong, Arunachal Pradesh', 28.172, 97.037, 15, 'Meyor and Mishmi', 'New Year at Dong, where India sees its first sunrise: a dawn walk to the viewpoint, live music, Meyor and Mishmi culture, food and craft stalls, and eco-camping in the Lohit valley.', 'Indian visitors need an Arunachal ILP; foreign nationals need a Protected Area Permit. From Dibrugarh or Tinsukia it''s about 300–360 km of mountain road via Tezu and Hayuliang, so plan two days and fill up at Tezu or Hayuliang, as pumps are scarce after that. The pre-dawn walk is near freezing. Walong has few rooms, so book early or camp. Passes are ₹3,000 for three days (₹600 for Anjaw locals); stays and treks cost extra. After the first edition, visitors complained about the fees and stall prices. Ridgeloom isn''t the organiser.', 'https://sunrisefestival.in/tickets/', NULL, NULL, '[]'::jsonb, '[]'::jsonb)
ON CONFLICT (slug) DO NOTHING;

-- Hornbill → Dong, for riders doing both. Only touches the original text.
UPDATE public.northeast_events
SET travel_notes = travel_notes || ' Riding on east after Hornbill? The Sunrise Festival at Dong starts 30 Dec.'
WHERE slug = 'hornbill-festival-2026'
  AND travel_notes = 'Kohima stays book out weeks ahead. Foreign nationals need a Protected Area Permit; Indian visitors from outside Nagaland need an ILP.';

COMMIT;
