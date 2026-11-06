-- ============ Phase 4D: Northeast Stays & Viral Cottages Hub ============
-- Community-submitted homestays. New submissions land as 'pending' and only
-- become public once an admin marks them 'verified'.
-- NOTE: Demo stays shown in the UI live client-side (src/data/demoStays.ts)
-- and are intentionally NOT seeded here.

CREATE TABLE public.stays (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  village text NOT NULL CHECK (char_length(village) BETWEEN 2 AND 120),
  state text NOT NULL CHECK (state IN (
    'Arunachal Pradesh','Assam','Manipur','Meghalaya',
    'Mizoram','Nagaland','Sikkim','Tripura'
  )),
  stay_type text NOT NULL DEFAULT 'homestay' CHECK (stay_type IN (
    'homestay','bamboo_hut','treehouse','cottage','floating_hut','eco_camp','farmstay'
  )),
  description text CHECK (char_length(description) <= 2000),
  latitude double precision CHECK (latitude BETWEEN 21 AND 30),
  longitude double precision CHECK (longitude BETWEEN 88 AND 98),
  price_min integer CHECK (price_min >= 0),
  price_max integer CHECK (price_max >= 0),
  host_name text CHECK (char_length(host_name) <= 120),
  host_community text CHECK (char_length(host_community) <= 120),
  host_phone text CHECK (host_phone ~ '^\+?[0-9 ]{7,16}$'),
  host_whatsapp text CHECK (host_whatsapp ~ '^\+?[0-9 ]{7,16}$'),
  -- Biker Truth Badges
  has_bike_parking boolean NOT NULL DEFAULT false,
  has_hot_water boolean NOT NULL DEFAULT false,
  has_fireplace boolean NOT NULL DEFAULT false,
  network_reliability text NOT NULL DEFAULT 'unknown' CHECK (network_reliability IN (
    'none','patchy','good','unknown'
  )),
  image_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (price_max IS NULL OR price_min IS NULL OR price_max >= price_min)
);

CREATE INDEX stays_state_status_idx ON public.stays (state, status);
CREATE INDEX stays_submitted_by_idx ON public.stays (submitted_by);

GRANT SELECT ON public.stays TO anon;
-- UPDATE/DELETE are granted but RLS restricts them to admins.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stays TO authenticated;
GRANT ALL ON public.stays TO service_role;

ALTER TABLE public.stays ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Verified stays are public" ON public.stays
  FOR SELECT USING (status = 'verified');

CREATE POLICY "Users see their own submissions" ON public.stays
  FOR SELECT TO authenticated USING (auth.uid() = submitted_by);

CREATE POLICY "Users submit pending stays" ON public.stays
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = submitted_by AND status = 'pending');

CREATE POLICY "Admins manage stays" ON public.stays
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_stays_updated_at BEFORE UPDATE ON public.stays
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
