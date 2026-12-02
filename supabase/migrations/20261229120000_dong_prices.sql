-- Sunrise Festival at Dong: current prices and three rider facts (2026-12-02, from sunrisefestival.in).
-- The early-bird passes (₹3,000 / ₹600 locals) have ended; passes are now ₹4,000 for three days or
-- ₹1,500 a day, and ₹800 / ₹300 for Anjaw locals with ID. Adds the Tezu airport, the official
-- base-camp tents and the festival helpline (active 27 Dec – 2 Jan). Bundled copy: src/data/northeastEvents.ts.
-- No file dependency: apply right after merge.

UPDATE public.northeast_events SET
  travel_notes = 'Indian visitors need an Arunachal ILP; foreign nationals need a Protected Area Permit. From Dibrugarh or Tinsukia it''s about 300–360 km of mountain road via Tezu and Hayuliang, so plan two days and fill up at Tezu or Hayuliang, as pumps are scarce after that. Tezu also has the nearest airport. The pre-dawn walk is near freezing. Walong has few rooms and the official stays are base-camp tents near Dong, so book early. Passes are ₹4,000 for three days or ₹1,500 a day (₹800 or ₹300 for Anjaw locals with ID) and cover entry only; stays and treks cost extra. After the first edition, visitors complained about the fees and stall prices. The festival helpline, +91 91811 19010, is open 27 Dec – 2 Jan only. Ridgeloom isn''t the organiser.'
  WHERE slug = 'dong-sunrise-2026';
