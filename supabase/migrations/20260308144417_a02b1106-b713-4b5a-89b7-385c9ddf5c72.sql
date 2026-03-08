
-- =============================================
-- Pit-Stop / Chai-Maggi Map Layer
-- =============================================
CREATE TABLE public.pit_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'chai-stall',
  must_try text,
  lat numeric(10,7) NOT NULL,
  lng numeric(10,7) NOT NULL,
  state text,
  route_name text,
  crowd_status text DEFAULT 'unknown',
  crowd_updated_at timestamptz,
  upvotes int DEFAULT 0,
  is_verified boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pit_stops ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view pit stops" ON public.pit_stops FOR SELECT USING (true);
CREATE POLICY "Auth users can add pit stops" ON public.pit_stops FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Authors can update own" ON public.pit_stops FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Crowd votes
CREATE TABLE public.pit_stop_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pit_stop_id uuid NOT NULL REFERENCES public.pit_stops(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vote_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(pit_stop_id, user_id)
);

ALTER TABLE public.pit_stop_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view votes" ON public.pit_stop_votes FOR SELECT USING (true);
CREATE POLICY "Auth users can vote" ON public.pit_stop_votes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can change vote" ON public.pit_stop_votes FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can remove vote" ON public.pit_stop_votes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- =============================================
-- Checkpoint / Border Crossing Data
-- =============================================
CREATE TABLE public.border_checkpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  from_state text NOT NULL,
  to_state text NOT NULL,
  lat numeric(10,7) NOT NULL,
  lng numeric(10,7) NOT NULL,
  documents_required text[] DEFAULT '{}',
  avg_wait_minutes int DEFAULT 15,
  tips text,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.border_checkpoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view checkpoints" ON public.border_checkpoints FOR SELECT USING (true);

-- Seed real NE border checkpoints
INSERT INTO public.border_checkpoints (name, from_state, to_state, lat, lng, documents_required, avg_wait_minutes, tips) VALUES
('Bhalukpong Check Gate', 'Assam', 'Arunachal Pradesh', 27.0133, 92.6500,
 ARRAY['Inner Line Permit (ILP)', 'Photo ID (Aadhaar/Passport)', 'Vehicle RC (if driving)'],
 30, 'Gate opens 6AM–6PM. Online ILP is faster on weekdays; gate ILP can be quicker on weekends when online servers are slow.'),

('Rangapara Check Post', 'Assam', 'Arunachal Pradesh', 26.8367, 92.6550,
 ARRAY['Inner Line Permit (ILP)', 'Photo ID'],
 20, 'Less crowded alternative to Bhalukpong. Open 7AM–5PM.'),

('Dimapur-Kohima Gate', 'Assam', 'Nagaland', 25.7100, 93.7300,
 ARRAY['Inner Line Permit (ILP)', 'Photo ID', 'Hotel booking confirmation'],
 25, 'ILP available at the gate but can take 1-2 hours. Online application recommended.'),

('Jatinga Check Post', 'Assam', 'Mizoram', 24.7500, 93.0000,
 ARRAY['Inner Line Permit (ILP)', 'Photo ID'],
 20, 'Remote checkpoint. Carry printed ILP copies as mobile network is spotty.'),

('Jiribam Gate', 'Assam', 'Manipur', 24.8000, 93.1200,
 ARRAY['Inner Line Permit (ILP)', 'Photo ID', 'Vehicle documents'],
 35, 'Heavy traffic during festivals. Budget extra 1-2 hours during Manipur Sangai Festival.'),

('Dawki Border', 'Meghalaya', 'Bangladesh', 25.1833, 92.0167,
 ARRAY['Passport', 'Visa', 'Bangladesh entry permit'],
 60, 'International border. Open 6AM–6PM IST. Currency exchange available at the gate.'),

('Mela Gate (Guwahati-Shillong)', 'Assam', 'Meghalaya', 25.9200, 91.8800,
 ARRAY['No permit required', 'Photo ID for hotels'],
 5, 'No ILP needed for Meghalaya. Quick pass-through, may have traffic during weekends.'),

('Rangiya-Bhutan Gate', 'Assam', 'Bhutan', 26.4500, 91.6200,
 ARRAY['Passport', 'Bhutan permit', 'Travel agency booking'],
 45, 'Must book through registered Bhutanese travel agency. Minimum daily tariff applies.');

-- =============================================
-- Hidden Gem badges + Eco Points
-- =============================================
INSERT INTO public.biker_badges (slug, name, description, icon, color, category, requirement_type, requirement_value) VALUES
('hidden-gem-hunter', 'Hidden Gem Hunter', 'Visited 5+ off-the-beaten-path locations', 'gem', '#8B5CF6', 'achievement', 'hidden_gems_visited', 5),
('eco-warrior', 'Eco Warrior', 'Earned 100+ eco-points through sustainable travel', 'leaf', '#22C55E', 'achievement', 'eco_points', 100),
('local-champion', 'Local Champion', 'Used Local Pilots for 3+ trips', 'heart', '#EC4899', 'social', 'local_pilots_used', 3),
('nomad', 'Digital Nomad', 'Stayed in 5+ village homestays', 'tent', '#F59E0B', 'achievement', 'homestays', 5),
('seven-sisters', 'Seven Sisters Complete', 'Visited all 7 sister states', 'star', '#EF4444', 'milestone', 'states_visited', 7)
ON CONFLICT (slug) DO NOTHING;

-- Add eco_points to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS eco_points int DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS hidden_gems_visited int DEFAULT 0;
