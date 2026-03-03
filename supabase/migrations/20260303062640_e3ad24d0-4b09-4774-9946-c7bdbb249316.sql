
-- Create rental_leads table to track booking interest
CREATE TABLE public.rental_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  vehicle_name text NOT NULL,
  vehicle_id text NOT NULL,
  pickup_date date,
  return_date date,
  destination text,
  drive_mode text NOT NULL DEFAULT 'self-drive',
  price_per_day numeric,
  status text NOT NULL DEFAULT 'pending',
  booking_id text NOT NULL DEFAULT ('TW-' || upper(substr(gen_random_uuid()::text, 1, 8))),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rental_leads ENABLE ROW LEVEL SECURITY;

-- Anyone can insert a lead (even unauthenticated for guest bookings)
CREATE POLICY "Anyone can create rental leads"
  ON public.rental_leads FOR INSERT
  WITH CHECK (true);

-- Users can view their own leads
CREATE POLICY "Users can view their own leads"
  ON public.rental_leads FOR SELECT
  USING (auth.uid() = user_id);

-- Users can update their own leads
CREATE POLICY "Users can update their own leads"
  ON public.rental_leads FOR UPDATE
  USING (auth.uid() = user_id);

CREATE INDEX idx_rental_leads_user ON public.rental_leads (user_id);
CREATE INDEX idx_rental_leads_status ON public.rental_leads (status, created_at DESC);

CREATE TRIGGER update_rental_leads_updated_at
  BEFORE UPDATE ON public.rental_leads
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
