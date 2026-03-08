
-- =============================================
-- Guides table for user-generated & editorial travel guides
-- =============================================
CREATE TABLE public.guides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  excerpt text,
  content text NOT NULL DEFAULT '',
  cover_image text,
  category text NOT NULL DEFAULT 'general',
  tags text[] DEFAULT '{}',
  state text,
  difficulty text,
  read_time_min int DEFAULT 5,
  is_featured boolean DEFAULT false,
  is_published boolean DEFAULT false,
  author_badge text,
  route_data jsonb,
  destination_preload text,
  views_count int DEFAULT 0,
  likes_count int DEFAULT 0,
  rating numeric(2,1) DEFAULT 0,
  source_diary_id uuid REFERENCES public.trip_diary_entries(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.guides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published guides" ON public.guides
  FOR SELECT USING (is_published = true);

CREATE POLICY "Authors can manage own guides" ON public.guides
  FOR ALL TO authenticated
  USING (auth.uid() = author_id)
  WITH CHECK (auth.uid() = author_id);

-- Index for fast filtering
CREATE INDEX idx_guides_category ON public.guides(category);
CREATE INDEX idx_guides_state ON public.guides(state);
CREATE INDEX idx_guides_featured ON public.guides(is_featured) WHERE is_featured = true;

-- Guide likes table
CREATE TABLE public.guide_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guide_id uuid NOT NULL REFERENCES public.guides(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(guide_id, user_id)
);

ALTER TABLE public.guide_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view guide likes" ON public.guide_likes FOR SELECT USING (true);
CREATE POLICY "Auth users can like" ON public.guide_likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can unlike" ON public.guide_likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Trigger to sync likes_count
CREATE OR REPLACE FUNCTION public.sync_guide_likes_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE guides SET likes_count = likes_count + 1 WHERE id = NEW.guide_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE guides SET likes_count = likes_count - 1 WHERE id = OLD.guide_id;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_sync_guide_likes
  AFTER INSERT OR DELETE ON public.guide_likes
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_guide_likes_count();

-- Seed Northeast-focused guides (author_id will need real users, using a placeholder approach)
-- We'll insert with a special function that uses the first available user
CREATE OR REPLACE FUNCTION public.seed_guides()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  SELECT user_id INTO v_user_id FROM profiles LIMIT 1;
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO guides (author_id, title, slug, excerpt, content, cover_image, category, tags, state, difficulty, read_time_min, is_featured, is_published, author_badge, destination_preload, rating, views_count) VALUES
  (v_user_id, 'Navigating the Sela Pass: A Biker''s Manual', 'sela-pass-bikers-manual',
   'Everything you need to know about conquering the legendary Sela Pass at 13,700ft on two wheels — gear, timing, fuel stops, and survival tips.',
   'The Sela Pass connects Tawang to the rest of Arunachal Pradesh...',
   'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=1200', 'bike-expeditions',
   ARRAY['Arunachal Pradesh', 'High Altitude', 'Adventure', 'Biker Manual'],
   'Arunachal Pradesh', 'expert', 25, true, true, 'veteran-biker', 'Tezpur to Tawang via Sela Pass', 4.9, 8540),

  (v_user_id, 'ILP Guide for Beginners: Your First Northeast Trip', 'ilp-guide-beginners',
   'A step-by-step guide to obtaining Inner Line Permits for Arunachal Pradesh, Nagaland, Mizoram, and Manipur.',
   'The Inner Line Permit is a travel document...',
   'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200', 'permits-logistics',
   ARRAY['ILP', 'Permits', 'Planning', 'First Timer'],
   NULL, 'beginner', 8, false, true, 'community-expert', NULL, 4.8, 15230),

  (v_user_id, 'The Best Monsoon Trails in Meghalaya', 'monsoon-trails-meghalaya',
   'Discover why Meghalaya''s living root bridges and waterfalls are even more magical during the monsoons — with route maps and rain-ready tips.',
   'Meghalaya receives some of the highest rainfall on Earth...',
   'https://images.unsplash.com/photo-1583309219338-a582f1f9ca6b?w=1200', 'bike-expeditions',
   ARRAY['Meghalaya', 'Monsoon', 'Waterfalls', 'Root Bridges', 'Rain-Ready'],
   'Meghalaya', 'intermediate', 18, false, true, 'verified-local-pilot', 'Shillong to Cherrapunji', 4.7, 11340),

  (v_user_id, 'Tawang Winter Survival: Biking at -15°C', 'tawang-winter-survival',
   'A comprehensive guide to winter biking in Tawang — from thermal layering to battery management and emergency contacts.',
   'Tawang in winter is a different beast entirely...',
   'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200', 'bike-expeditions',
   ARRAY['Tawang', 'Winter', 'Survival', 'Extreme'],
   'Arunachal Pradesh', 'expert', 22, false, true, 'veteran-biker', 'Tawang Winter Circuit', 4.9, 6780),

  (v_user_id, 'Kaziranga to Majuli: The River Island Expedition', 'kaziranga-majuli-expedition',
   'A 3-day bike expedition from Kaziranga''s one-horned rhino habitat to Majuli — the world''s largest river island.',
   'This route takes you through the heart of Assam...',
   'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200', 'itinerary',
   ARRAY['Assam', 'Wildlife', 'River Island', 'Culture'],
   'Assam', 'beginner', 12, false, true, 'verified-local-pilot', 'Kaziranga to Majuli Island', 4.8, 9210),

  (v_user_id, 'Bike Maintenance in Remote Northeast Terrain', 'bike-maintenance-remote-ne',
   'How to handle punctures, chain issues, and electrical failures when you''re 100km from the nearest mechanic.',
   'The Northeast is unforgiving to unprepared machines...',
   'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=1200', 'bike-maintenance',
   ARRAY['Maintenance', 'Emergency', 'Tips', 'Technical'],
   NULL, 'intermediate', 15, false, true, 'veteran-biker', NULL, 4.6, 7430),

  (v_user_id, 'Hornbill Festival: The Ultimate Cultural Immersion', 'hornbill-festival-guide',
   'Plan your trip to Nagaland''s legendary Hornbill Festival — dates, tribes, food, and how to get the most authentic experience.',
   'The Hornbill Festival is Nagaland''s biggest cultural event...',
   'https://images.unsplash.com/photo-1523712999610-f77fbcfc3843?w=1200', 'food-culture',
   ARRAY['Nagaland', 'Festival', 'Culture', 'Tribal'],
   'Nagaland', 'beginner', 10, false, true, 'verified-local-pilot', 'Dimapur to Kisama Heritage Village', 4.9, 13560),

  (v_user_id, 'Dawki River & Mawlynnong: Asia''s Cleanest Village', 'dawki-mawlynnong-guide',
   'Crystal-clear waters of Dawki and the pristine Mawlynnong village — a photographer''s paradise on two wheels.',
   'The Dawki River is famous for its transparent waters...',
   'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200', 'photography',
   ARRAY['Meghalaya', 'Photography', 'Nature', 'Clean Village'],
   'Meghalaya', 'beginner', 8, false, true, 'community-expert', 'Shillong to Dawki', 4.7, 10890),

  (v_user_id, 'Imphal to Moreh: The Myanmar Border Run', 'imphal-moreh-border-run',
   'An adventurous ride to India''s gateway to Southeast Asia — with tips on permits, fuel, and the legendary Manipur roads.',
   'The road from Imphal to Moreh takes you through...',
   'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1200', 'bike-expeditions',
   ARRAY['Manipur', 'Border', 'Adventure', 'Offbeat'],
   'Manipur', 'intermediate', 14, false, true, 'veteran-biker', 'Imphal to Moreh Border', 4.5, 5430);

END;
$$;

SELECT public.seed_guides();
DROP FUNCTION public.seed_guides();
