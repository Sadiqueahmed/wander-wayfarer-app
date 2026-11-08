-- P5.3: rental_leads becomes enquiries, one log for every listing type.
-- A traveller taps Call or WhatsApp; the conversation goes straight to the
-- host (zero commission) and, when they're signed in, we keep a record so
-- they can find it again and hosts can later see demand (P5.4).
--
-- Also closes two leaks from the old vendor flow:
--  * any account with the 'vendor' role could read every lead;
--  * each new lead sent a notification (vehicle, destination, reference) to
--    10 arbitrary users.
-- Nobody holds the vendor role today. Hosts see their own listing's
-- enquiries once listings have owners (P5.4).

ALTER TABLE public.rental_leads RENAME TO enquiries;

-- Old vendor flow: triggers, policies, functions and claim columns.
DROP TRIGGER IF EXISTS on_new_rental_lead ON public.enquiries;
DROP TRIGGER IF EXISTS trg_enforce_rental_lead_vendor_update ON public.enquiries;
DROP FUNCTION IF EXISTS public.notify_new_rental_lead();
DROP FUNCTION IF EXISTS public.enforce_rental_lead_vendor_update();
DROP POLICY IF EXISTS "Vendors can view all leads" ON public.enquiries;
DROP POLICY IF EXISTS "Vendors can claim leads" ON public.enquiries;
DROP POLICY IF EXISTS "Users can update their own leads" ON public.enquiries;
DROP POLICY IF EXISTS "Signed-in users can create rental leads" ON public.enquiries;
DROP POLICY IF EXISTS "Users can view their own leads" ON public.enquiries;
ALTER TABLE public.enquiries DROP COLUMN claimed_by, DROP COLUMN claimed_at, DROP COLUMN vendor_notes, DROP COLUMN price_per_day;

-- Rentals-only names become general ones.
ALTER TABLE public.enquiries RENAME COLUMN vehicle_name TO listing_name;
ALTER TABLE public.enquiries RENAME COLUMN pickup_date TO start_date;
ALTER TABLE public.enquiries RENAME COLUMN return_date TO end_date;
ALTER TABLE public.enquiries RENAME COLUMN booking_id TO reference;
ALTER TABLE public.enquiries ALTER COLUMN drive_mode DROP NOT NULL, ALTER COLUMN drive_mode DROP DEFAULT;

ALTER TABLE public.enquiries
  ADD COLUMN listing_id uuid REFERENCES public.stays(id) ON DELETE SET NULL,
  ADD COLUMN channel text CHECK (channel IN ('whatsapp','call')),
  ADD COLUMN guests smallint CHECK (guests BETWEEN 1 AND 50),
  ADD COLUMN message text CHECK (char_length(message) <= 1000);

-- Since P5.1, vehicle_id holds the listing id; older rows hold text ids.
UPDATE public.enquiries e SET listing_id = s.id
FROM public.stays s
WHERE e.vehicle_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND s.id = e.vehicle_id::uuid;
ALTER TABLE public.enquiries DROP COLUMN vehicle_id;

ALTER TABLE public.enquiries ADD CONSTRAINT enquiries_dates_check CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date);
ALTER INDEX public.idx_rental_leads_user RENAME TO enquiries_user_idx;
ALTER INDEX public.idx_rental_leads_status RENAME TO enquiries_status_idx;
ALTER INDEX public.rental_leads_pkey RENAME TO enquiries_pkey;
ALTER TRIGGER update_rental_leads_updated_at ON public.enquiries RENAME TO enquiries_updated_at;
CREATE UNIQUE INDEX enquiries_reference_key ON public.enquiries (reference);
CREATE INDEX enquiries_listing_idx ON public.enquiries (listing_id, created_at DESC);

-- Signed-in travellers log their own enquiry, only to a verified listing
-- (the only ones that show Call and WhatsApp).
CREATE POLICY "Travellers log their own enquiries" ON public.enquiries
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending'
    AND channel IN ('whatsapp','call')
    AND reference ~ '^TW-[A-Z0-9]{8}$'
    AND char_length(btrim(listing_name)) BETWEEN 1 AND 120
    AND (destination IS NULL OR char_length(destination) <= 120)
    AND (drive_mode IS NULL OR drive_mode IN ('self-drive','with-driver'))
    AND EXISTS (SELECT 1 FROM public.stays s WHERE s.id = listing_id AND s.status = 'verified')
  );

CREATE POLICY "Travellers see their own enquiries" ON public.enquiries
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins see all enquiries" ON public.enquiries
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Spam guard: 30 enquiries a day per traveller is plenty for a real trip.
CREATE OR REPLACE FUNCTION public.limit_enquiries_per_day()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (SELECT count(*) FROM public.enquiries
      WHERE user_id = NEW.user_id AND created_at > now() - interval '1 day') >= 30 THEN
    RAISE EXCEPTION 'Too many enquiries today. Please try again tomorrow.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER enquiries_daily_limit
  BEFORE INSERT ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.limit_enquiries_per_day();

-- Nothing listens for live enquiry changes any more.
ALTER PUBLICATION supabase_realtime DROP TABLE public.enquiries;
ALTER TABLE public.enquiries REPLICA IDENTITY DEFAULT;
