
-- 1. Newsletter unique email
CREATE UNIQUE INDEX IF NOT EXISTS newsletter_subscribers_email_uidx
  ON public.newsletter_subscribers (lower(email));

-- 2. Post views: bind user_id to auth.uid() or null
DROP POLICY IF EXISTS "Views are insertable by anyone" ON public.post_views;
CREATE POLICY "Views are insertable with matching identity"
  ON public.post_views FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

-- 3. Rental leads: restrict vendor updates to claim fields only via trigger
CREATE OR REPLACE FUNCTION public.enforce_rental_lead_vendor_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only enforce when the updater is a vendor and NOT the owner
  IF auth.uid() IS DISTINCT FROM OLD.user_id
     AND public.has_role(auth.uid(), 'vendor'::app_role) THEN
    -- Lock down all columns except claim-related ones
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.vehicle_name IS DISTINCT FROM OLD.vehicle_name
       OR NEW.destination IS DISTINCT FROM OLD.destination
       OR NEW.drive_mode IS DISTINCT FROM OLD.drive_mode
       OR NEW.booking_id IS DISTINCT FROM OLD.booking_id
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Vendors may only update claim fields (status, claimed_by, vendor_notes, claimed_at)';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_rental_lead_vendor_update ON public.rental_leads;
CREATE TRIGGER trg_enforce_rental_lead_vendor_update
  BEFORE UPDATE ON public.rental_leads
  FOR EACH ROW EXECUTE FUNCTION public.enforce_rental_lead_vendor_update();
