-- Add vendor fields to rental_leads
ALTER TABLE public.rental_leads 
  ADD COLUMN IF NOT EXISTS claimed_by text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS vendor_notes text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS claimed_at timestamptz DEFAULT NULL;

-- Allow vendors (unauthenticated for now, simple dashboard) to view all leads
DROP POLICY IF EXISTS "Vendors can view all leads" ON public.rental_leads;
CREATE POLICY "Vendors can view all leads"
ON public.rental_leads
FOR SELECT
TO authenticated
USING (true);

-- Allow status updates by any authenticated user (vendor claiming)
DROP POLICY IF EXISTS "Vendors can claim leads" ON public.rental_leads;
CREATE POLICY "Vendors can claim leads"
ON public.rental_leads
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);