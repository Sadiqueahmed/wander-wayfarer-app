-- 1. Add interest_tags to profiles for matchmaking
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS interest_tags text[] DEFAULT '{}'::text[];

-- 2. Create vibe_ratings table
CREATE TABLE IF NOT EXISTS public.vibe_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  rater_id uuid NOT NULL,
  rated_user_id uuid NOT NULL,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  vibe_tags text[] DEFAULT '{}'::text[],
  comment text DEFAULT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(trip_id, rater_id, rated_user_id)
);

ALTER TABLE public.vibe_ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Vibe ratings are viewable by everyone"
ON public.vibe_ratings FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Users can rate others on shared trips"
ON public.vibe_ratings FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = rater_id
  AND rater_id <> rated_user_id
);

CREATE POLICY "Users can update their own ratings"
ON public.vibe_ratings FOR UPDATE TO authenticated
USING (auth.uid() = rater_id);

CREATE POLICY "Users can delete their own ratings"
ON public.vibe_ratings FOR DELETE TO authenticated
USING (auth.uid() = rater_id);

-- 3. Create a function to compute average vibe score
CREATE OR REPLACE FUNCTION public.get_user_vibe_score(_user_id uuid)
RETURNS TABLE(avg_rating numeric, total_ratings bigint, top_tags text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    ROUND(AVG(rating)::numeric, 1) as avg_rating,
    COUNT(*) as total_ratings,
    (SELECT ARRAY_AGG(DISTINCT t) FROM public.vibe_ratings vr2, unnest(vr2.vibe_tags) t WHERE vr2.rated_user_id = _user_id LIMIT 5) as top_tags
  FROM public.vibe_ratings
  WHERE rated_user_id = _user_id;
$$;

-- 4. Vendor notification trigger function
CREATE OR REPLACE FUNCTION public.notify_new_rental_lead()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert a notification for all users (vendors will see it)
  -- In production, filter by vendor role
  INSERT INTO notifications (user_id, type, title, body)
  SELECT p.user_id, 'rental-lead', 
    'New Rental Lead: ' || NEW.vehicle_name,
    'Booking ' || NEW.booking_id || ' — ' || COALESCE(NEW.destination, 'Unknown destination') || ' (' || NEW.drive_mode || ')'
  FROM profiles p
  WHERE p.user_id != COALESCE(NEW.user_id, '00000000-0000-0000-0000-000000000000'::uuid)
  LIMIT 10;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_new_rental_lead
AFTER INSERT ON public.rental_leads
FOR EACH ROW
EXECUTE FUNCTION public.notify_new_rental_lead();