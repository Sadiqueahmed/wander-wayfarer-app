
-- Create profile for existing user if not exists
INSERT INTO public.profiles (user_id, full_name, avatar_url, bio, location, is_verified, completed_trips_count)
VALUES (
  'de22f457-ff70-4a57-b3e6-238a0578fe80',
  'TripWeave Team',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100',
  'Official TripWeave editorial team.',
  'Guwahati, Assam',
  true, 25
) ON CONFLICT (user_id) DO NOTHING;

-- Seed guides
INSERT INTO public.guides (author_id, title, slug, excerpt, content, cover_image, category, tags, state, difficulty, read_time_min, is_featured, is_published, author_badge, destination_preload, views_count, likes_count, rating) VALUES
('de22f457-ff70-4a57-b3e6-238a0578fe80', 'Ultimate Guwahati to Tawang Bike Expedition', 'guwahati-tawang-bike-expedition',
 'A complete 5-day riding guide through Arunachal Pradesh — covering Sela Pass, Bomdila, and the legendary Tawang Monastery.',
 E'## Day 1: Guwahati → Bhalukpong (250 km)\n\nStart early from Guwahati and ride through the lush plains of Assam. The road is mostly flat NH-15 until you reach Bhalukpong, the gateway to Arunachal Pradesh.\n\n**Key stops:** Nameri National Park viewpoint, Bhalukpong checkpost (ILP required)\n\n**Road condition:** Excellent till Tezpur, moderate after\n\n---\n\n## Day 2: Bhalukpong → Bomdila (150 km)\n\nThe climb begins! Winding mountain roads through dense forests. You''ll gain over 2,500m elevation today.\n\n**Key stops:** Tipi Orchid Center, Rupa village, Bomdila Monastery\n\n**Tips:** Start by 6 AM. Roads can get foggy after noon.\n\n---\n\n## Day 3: Bomdila → Tawang via Sela Pass (180 km)\n\nThe crown jewel of this route. Sela Pass at 4,170m is breathtaking — literally.\n\n**Key stops:** Sela Pass, Jaswant Garh War Memorial, Nuranang Falls\n\n**Warning:** Altitude sickness possible. Carry Diamox.\n\n---\n\n## Day 4: Tawang Exploration\n\nExplore Tawang Monastery (2nd largest in the world), Urgelling Monastery, and the Tawang War Memorial.\n\n---\n\n## Day 5: Return Journey\n\nStart the 2-day return ride. Stop at Dirang for a hot spring soak.\n\n## Essential Gear\n- Riding jacket with thermal liner\n- Waterproof panniers\n- Chain lube and basic toolkit\n- ILP (Inner Line Permit)\n\n## Fuel Stops\nTezpur, Bhalukpong, Bomdila, Tawang. **No fuel between Bomdila and Tawang** — carry a 5L jerry can.',
 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800',
 'bike-expeditions', ARRAY['tawang','sela-pass','arunachal','bike-trip','monastery'], 'Arunachal Pradesh', 'expert',
 12, true, true, 'veteran-biker', 'Tawang, Arunachal Pradesh', 2450, 89, 4.8),

('de22f457-ff70-4a57-b3e6-238a0578fe80', 'ILP & Permit Guide: Everything You Need for Northeast India', 'ilp-permit-guide-northeast',
 'Demystifying Inner Line Permits, Protected Area Permits, and Restricted Area Permits for all 8 NE states.',
 E'## What is an ILP?\n\nThe Inner Line Permit is required by Indian citizens to enter certain NE states.\n\n## States Requiring ILP\n\n1. **Arunachal Pradesh** — Required\n2. **Nagaland** — Required\n3. **Mizoram** — Required\n4. **Manipur** — Required since 2020\n\n## How to Apply\n\n### Arunachal Pradesh\n- Visit: arunachalilp.com\n- Documents: Aadhaar, passport photo, travel dates\n- Processing: 2-5 working days\n- Cost: Free\n\n### Nagaland\n- Apply at: nagalandilp.in\n- Processing: 1-3 days\n\n## Tips\n- Carry **physical printouts**\n- Keep 5+ photocopies\n- Some checkpoints close at 4 PM\n- Apply 2 weeks ahead',
 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=800',
 'permits-logistics', ARRAY['ilp','permits','arunachal','nagaland'], NULL, 'beginner',
 8, false, true, 'community-expert', NULL, 1820, 156, 4.9),

('de22f457-ff70-4a57-b3e6-238a0578fe80', 'Meghalaya Living Root Bridges: A Photography Guide', 'meghalaya-living-root-bridges-photography',
 'How to capture the magic of Cherrapunji''s living root bridges — best times, gear tips, and hidden viewpoints.',
 E'## Overview\n\nThe living root bridges of Meghalaya are among the most photographed natural wonders of India.\n\n## The Double Decker Bridge (Nongriat)\n\nReaching it requires ~3,500 steps down (and back up!).\n\n### Best Time to Shoot\n- **Golden hour:** 6:30-7:30 AM\n- **Overcast days** for saturated greens\n\n### Gear\n- Wide-angle lens (16-35mm)\n- Polarizing filter\n- Rain cover\n- Tripod\n\n## Hidden Gems\n1. **Ritymmen Bridge** — Less crowded\n2. **Mawlynnong Root Bridge** — Near Asia''s cleanest village\n3. **Wahthyllong Bridge** — Almost unknown',
 'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?w=800',
 'photography', ARRAY['meghalaya','root-bridges','cherrapunji','photography'], 'Meghalaya', 'intermediate',
 10, false, true, 'verified-local-pilot', 'Cherrapunji, Meghalaya', 1340, 67, 4.6),

('de22f457-ff70-4a57-b3e6-238a0578fe80', 'Naga Kitchen: Street Food Trail in Kohima', 'naga-kitchen-street-food-trail',
 'A foodie''s guide to authentic Naga cuisine — smoked pork, axone, and the legendary raja mircha.',
 E'## Why Naga Food?\n\nBold, smoky, fermented — unlike anything else in India.\n\n## Must-Try Dishes\n\n### 1. Smoked Pork with Axone\nAxone (fermented soybean) combined with smoked pork belly.\n**Where:** Dream Café, Kohima (₹180)\n\n### 2. Raja Mircha Chutney\nMade from Bhut Jolokia (ghost pepper).\n\n### 3. Bamboo Steamed Fish\nFresh river fish steamed inside bamboo.\n\n### 4. Galho\nRice porridge with smoked meat and greens.',
 'https://images.unsplash.com/photo-1567337710282-00832b415979?w=800',
 'food-culture', ARRAY['nagaland','kohima','street-food','naga-cuisine'], 'Nagaland', 'beginner',
 7, false, true, 'verified-local-pilot', 'Kohima, Nagaland', 980, 45, 4.5),

('de22f457-ff70-4a57-b3e6-238a0578fe80', 'Monsoon Riding in Assam: Survival Tips', 'monsoon-riding-assam-survival',
 'How to ride safely through Assam''s dramatic monsoon season with the best routes and gear.',
 E'## Monsoon Season\n\nJune to September. Heavy rainfall but stunning landscapes.\n\n## Essential Gear\n- Full waterproof riding suit\n- Anti-fog visor insert\n- Waterproof gloves\n- Dry bags for electronics\n\n## Safe Routes\n\n### ✅ Guwahati → Shillong (NH6)\nWell-maintained.\n\n### ✅ Kaziranga Circuit\nFlat terrain, good roads.\n\n### ⚠️ Guwahati → Tezpur\nCheck flood levels.\n\n### ❌ Avoid: Silchar-Imphal\nLandslides extremely common.',
 'https://images.unsplash.com/photo-1534274988757-a28bf1a57c17?w=800',
 'bike-expeditions', ARRAY['assam','monsoon','riding-tips','safety'], 'Assam', 'intermediate',
 9, false, true, 'veteran-biker', 'Guwahati, Assam', 760, 34, 4.3),

('de22f457-ff70-4a57-b3e6-238a0578fe80', 'Basic Bike Maintenance for Long Northeast Rides', 'bike-maintenance-northeast-rides',
 'Pre-ride checks, roadside fixes, and the toolkit every biker needs for remote NE India roads.',
 E'## Pre-Ride Checklist (T-CLOCS)\n\n- **T**ires: Pressure, tread, cracks\n- **C**ontrols: Levers, cables, throttle\n- **L**ights: All working\n- **O**il: Engine oil, chain lube\n- **C**hassis: Frame, suspension\n- **S**tand: Springs\n\n## Essential Toolkit\n1. Multi-socket wrench set\n2. Screwdriver set\n3. Pliers\n4. Spare levers\n5. Puncture kit + CO2 inflator\n\n## Common Fixes\n\n### Flat Tyre\n1. Find puncture\n2. Insert reamer\n3. Thread plug\n4. Push in and inflate',
 'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=800',
 'bike-maintenance', ARRAY['maintenance','toolkit','repair','pre-ride'], NULL, 'beginner',
 6, false, true, NULL, NULL, 1120, 78, 4.7)
ON CONFLICT DO NOTHING;
