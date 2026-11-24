-- SOS location accuracy (beta fix, 2026-11-24).
--
-- An SOS used the phone's first quick reading, often a cell-tower or cached
-- position up to ~20 km off. The app now waits for a GPS fix and keeps moving
-- a live SOS to better fixes. This stores how accurate the location is, so
-- responders are told when it's rough.
--
-- Additive and safe to apply before or after the deploy: the app sends without
-- the column until it exists.

ALTER TABLE public.sos_requests
  ADD COLUMN IF NOT EXISTS accuracy_m integer CHECK (accuracy_m IS NULL OR accuracy_m >= 0);

-- Only the rider who sent the SOS can change its accuracy (like its location).
CREATE OR REPLACE FUNCTION public.guard_sos_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- The cleanup job and edge functions run without a user.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'An SOS can''t be moved to another rider' USING ERRCODE = '42501';
  END IF;
  IF auth.uid() IS DISTINCT FROM OLD.user_id THEN
    IF NEW.lat IS DISTINCT FROM OLD.lat OR NEW.lng IS DISTINCT FROM OLD.lng
       OR NEW.accuracy_m IS DISTINCT FROM OLD.accuracy_m
       OR NEW.sos_type IS DISTINCT FROM OLD.sos_type OR NEW.message IS DISTINCT FROM OLD.message THEN
      RAISE EXCEPTION 'Only the rider who sent this SOS can change it' USING ERRCODE = '42501';
    END IF;
    IF OLD.responder_id IS NOT NULL AND NEW.responder_id IS DISTINCT FROM OLD.responder_id THEN
      RAISE EXCEPTION 'Someone is already responding to this SOS' USING ERRCODE = '42501';
    END IF;
    IF NEW.is_active AND NOT OLD.is_active THEN
      RAISE EXCEPTION 'Only the rider who sent this SOS can reopen it' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_sos_update() FROM PUBLIC, anon, authenticated;
