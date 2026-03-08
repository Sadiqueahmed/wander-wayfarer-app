-- Add discovery_status and biker_friendly columns to destinations
ALTER TABLE public.destinations 
  ADD COLUMN IF NOT EXISTS discovery_status text NOT NULL DEFAULT 'iconic',
  ADD COLUMN IF NOT EXISTS biker_friendly boolean DEFAULT false;