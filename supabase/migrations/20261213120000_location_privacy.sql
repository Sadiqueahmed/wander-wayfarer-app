-- Location privacy review (pre-beta check, 2026-11-23). Findings: docs/PRIVACY-LOCATION.md.
--
-- 1. Old locations are now cleaned up on a schedule. Until now, idle rides
--    were only ended (and their positions deleted) when someone started a new
--    ride, so a ride left open could keep riders' last positions for days.
--    A pg_cron job now runs every 15 minutes:
--      - ends rides with no updates for 12 hours (the app already treats them
--        as over at 12 h) and deletes their positions and check-ins;
--      - deletes any position or check-in still attached to an ended ride;
--      - closes SOS alerts still open after 24 hours, so a forgotten SOS
--        doesn't keep showing a rider's exact spot to every signed-in user.
-- 2. Claiming an SOS can't change it. The "claim" policy let a responder
--    update any column of someone else's SOS (its location, message, even who
--    sent it). A trigger now allows others to change only the responder and
--    the open/closed state, and nobody can change who sent it.
--
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

/* ─── 1. scheduled cleanup ─── */

-- Same as the Tell Home version, but at 12 h (was 24 h).
CREATE OR REPLACE FUNCTION public.end_idle_live_rides()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH ended AS (
    UPDATE public.live_rides
       SET status = 'ended', ended_at = now()
     WHERE status = 'active' AND last_activity_at < now() - interval '12 hours'
    RETURNING id
  ), gone_positions AS (
    DELETE FROM public.live_positions WHERE ride_id IN (SELECT id FROM ended)
  )
  DELETE FROM public.live_checkins WHERE ride_id IN (SELECT id FROM ended);
$$;

CREATE OR REPLACE FUNCTION public.location_privacy_cleanup()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.end_idle_live_rides();

  DELETE FROM public.live_positions p USING public.live_rides r
   WHERE r.id = p.ride_id AND r.status = 'ended';
  DELETE FROM public.live_checkins c USING public.live_rides r
   WHERE r.id = c.ride_id AND r.status = 'ended';

  UPDATE public.sos_requests
     SET is_active = false, resolved_at = coalesce(resolved_at, now())
   WHERE is_active AND created_at < now() - interval '24 hours';
END;
$$;

REVOKE ALL ON FUNCTION public.end_idle_live_rides(), public.location_privacy_cleanup() FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

-- Scheduling under the same name again replaces the job.
SELECT cron.schedule('location-privacy-cleanup', '*/15 * * * *', 'SELECT public.location_privacy_cleanup()');

/* ─── 2. claiming an SOS can't change it ─── */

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

DROP TRIGGER IF EXISTS sos_requests_guard_update ON public.sos_requests;
CREATE TRIGGER sos_requests_guard_update
  BEFORE UPDATE ON public.sos_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_sos_update();

COMMIT;
