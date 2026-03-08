
-- =============================================
-- Biker Badges System
-- =============================================
CREATE TABLE public.biker_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  icon text NOT NULL DEFAULT 'shield',
  color text NOT NULL DEFAULT '#FB923C',
  category text NOT NULL DEFAULT 'achievement',
  requirement_type text NOT NULL DEFAULT 'manual',
  requirement_value int DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.biker_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view badges" ON public.biker_badges FOR SELECT USING (true);

-- User earned badges
CREATE TABLE public.user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_id uuid NOT NULL REFERENCES public.biker_badges(id) ON DELETE CASCADE,
  awarded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, badge_id)
);

ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view user badges" ON public.user_badges FOR SELECT USING (true);
CREATE POLICY "Users can see own badges" ON public.user_badges FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Add community metadata columns for biker club info
ALTER TABLE public.communities ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE public.communities ADD COLUMN IF NOT EXISTS formation_year int;
ALTER TABLE public.communities ADD COLUMN IF NOT EXISTS admin_name text;
ALTER TABLE public.communities ADD COLUMN IF NOT EXISTS community_type text DEFAULT 'general';

-- Seed biker badge definitions
INSERT INTO public.biker_badges (slug, name, description, icon, color, category, requirement_type, requirement_value) VALUES
  ('road-captain', 'Road Captain', 'Led 5+ group rides', 'compass', '#FB923C', 'leadership', 'rides_led', 5),
  ('trail-blazer', 'Trail Blazer', 'Completed 10+ rides on secret trails', 'map', '#22C55E', 'achievement', 'trail_rides', 10),
  ('monsoon-warrior', 'Monsoon Warrior', 'Completed 3+ rain-ready rides', 'cloud-rain', '#06B6D4', 'achievement', 'rain_rides', 3),
  ('century-rider', 'Century Rider', 'Completed 100+ rides total', 'award', '#EAB308', 'milestone', 'total_rides', 100),
  ('iron-butt', 'Iron Butt', 'Single ride exceeding 1000km', 'zap', '#EF4444', 'achievement', 'manual', 0),
  ('northeast-explorer', 'Northeast Explorer', 'Visited all 8 NE states by bike', 'globe', '#8B5CF6', 'achievement', 'states_visited', 8),
  ('dawn-patrol', 'Dawn Patrol', 'Started 5+ rides before sunrise', 'sunrise', '#F97316', 'achievement', 'dawn_rides', 5),
  ('brotherhood', 'Brotherhood', 'Member of 3+ riding communities', 'users', '#3B82F6', 'social', 'communities_joined', 3),
  ('first-ride', 'First Ride', 'Completed your first group ride', 'bike', '#10B981', 'milestone', 'total_rides', 1),
  ('mechanic', 'Trail Mechanic', 'Helped 5+ riders with breakdowns', 'wrench', '#6366F1', 'social', 'manual', 0),
  ('photo-rider', 'Photo Rider', 'Shared 50+ ride photos', 'camera', '#EC4899', 'social', 'photos_shared', 50),
  ('night-owl', 'Night Owl', 'Completed 3+ night rides', 'moon', '#1E293B', 'achievement', 'night_rides', 3),
  ('summit-seeker', 'Summit Seeker', 'Reached 5+ mountain passes above 3000m', 'mountain', '#78716C', 'achievement', 'manual', 0),
  ('river-crosser', 'River Crosser', 'Crossed 10+ river crossings on bike', 'waves', '#0EA5E9', 'achievement', 'manual', 0),
  ('verified-rider', 'Verified Rider', 'Verified traveler with 3+ completed trips', 'check-circle', '#10B981', 'trust', 'completed_trips', 3);

-- Auto-award 'verified-rider' badge when user gets verified
CREATE OR REPLACE FUNCTION public.auto_award_verified_badge()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_badge_id uuid;
BEGIN
  IF NEW.is_verified = true AND (OLD.is_verified IS DISTINCT FROM true) THEN
    SELECT id INTO v_badge_id FROM biker_badges WHERE slug = 'verified-rider' LIMIT 1;
    IF v_badge_id IS NOT NULL THEN
      INSERT INTO user_badges (user_id, badge_id) VALUES (NEW.user_id, v_badge_id)
      ON CONFLICT (user_id, badge_id) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_award_verified_badge
  AFTER UPDATE OF is_verified ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_award_verified_badge();

-- Auto-award 'first-ride' badge on first ride participation
CREATE OR REPLACE FUNCTION public.auto_award_first_ride_badge()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_badge_id uuid;
  v_count int;
BEGIN
  SELECT count(*) INTO v_count FROM ride_participants WHERE user_id = NEW.user_id;
  IF v_count = 1 THEN
    SELECT id INTO v_badge_id FROM biker_badges WHERE slug = 'first-ride' LIMIT 1;
    IF v_badge_id IS NOT NULL THEN
      INSERT INTO user_badges (user_id, badge_id) VALUES (NEW.user_id, v_badge_id)
      ON CONFLICT (user_id, badge_id) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_award_first_ride
  AFTER INSERT ON public.ride_participants
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_award_first_ride_badge();

-- Auto-award 'brotherhood' badge when joining 3rd community
CREATE OR REPLACE FUNCTION public.auto_award_brotherhood_badge()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_badge_id uuid;
  v_count int;
BEGIN
  SELECT count(*) INTO v_count FROM community_members WHERE user_id = NEW.user_id;
  IF v_count >= 3 THEN
    SELECT id INTO v_badge_id FROM biker_badges WHERE slug = 'brotherhood' LIMIT 1;
    IF v_badge_id IS NOT NULL THEN
      INSERT INTO user_badges (user_id, badge_id) VALUES (NEW.user_id, v_badge_id)
      ON CONFLICT (user_id, badge_id) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_award_brotherhood
  AFTER INSERT ON public.community_members
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_award_brotherhood_badge();
