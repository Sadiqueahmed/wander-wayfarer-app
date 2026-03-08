
-- Auto-grant verified traveler when completed_trips_count >= 3
CREATE OR REPLACE FUNCTION public.auto_verify_traveler()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.completed_trips_count >= 3 AND (OLD.completed_trips_count < 3 OR OLD.is_verified = false) THEN
    NEW.is_verified := true;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_verify_traveler
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_verify_traveler();

-- Also increment completed_trips_count when a trip status changes to 'completed'
CREATE OR REPLACE FUNCTION public.increment_completed_trips()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status <> 'completed') THEN
    UPDATE profiles SET completed_trips_count = completed_trips_count + 1 WHERE user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_increment_completed_trips
  AFTER UPDATE ON public.trips
  FOR EACH ROW
  EXECUTE FUNCTION public.increment_completed_trips();

-- Add community_events table for community detail pages
CREATE TABLE public.community_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  creator_id uuid NOT NULL,
  title text NOT NULL,
  description text,
  event_date timestamptz,
  location text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Events viewable by everyone" ON public.community_events FOR SELECT USING (true);
CREATE POLICY "Members can create events" ON public.community_events FOR INSERT WITH CHECK (
  auth.uid() = creator_id AND EXISTS (
    SELECT 1 FROM community_members WHERE community_id = community_events.community_id AND user_id = auth.uid()
  )
);
CREATE POLICY "Creators can update events" ON public.community_events FOR UPDATE USING (auth.uid() = creator_id);
CREATE POLICY "Creators can delete events" ON public.community_events FOR DELETE USING (auth.uid() = creator_id);
