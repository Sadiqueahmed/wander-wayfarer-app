
-- Create ride_plans table
CREATE TABLE public.ride_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL,
  title text NOT NULL,
  route text NOT NULL,
  description text,
  ride_date date NOT NULL,
  difficulty text NOT NULL DEFAULT 'moderate',
  max_riders integer NOT NULL DEFAULT 10,
  vehicle_tags text[] DEFAULT '{}'::text[],
  is_rain_ready boolean DEFAULT false,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ride_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ride plans are viewable by everyone" ON public.ride_plans FOR SELECT USING (true);
CREATE POLICY "Users can create ride plans" ON public.ride_plans FOR INSERT WITH CHECK (auth.uid() = creator_id);
CREATE POLICY "Users can update their own ride plans" ON public.ride_plans FOR UPDATE USING (auth.uid() = creator_id);
CREATE POLICY "Users can delete their own ride plans" ON public.ride_plans FOR DELETE USING (auth.uid() = creator_id);

-- Create ride_participants table
CREATE TABLE public.ride_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL REFERENCES public.ride_plans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(ride_id, user_id)
);

ALTER TABLE public.ride_participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ride participants are viewable by everyone" ON public.ride_participants FOR SELECT USING (true);
CREATE POLICY "Users can join rides" ON public.ride_participants FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can leave rides" ON public.ride_participants FOR DELETE USING (auth.uid() = user_id);

-- Add updated_at trigger
CREATE TRIGGER update_ride_plans_updated_at BEFORE UPDATE ON public.ride_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
