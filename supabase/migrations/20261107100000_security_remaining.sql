-- P0.3: remaining security items.
--  1. Community pins and road reports: only admins can change verification,
--     votes or ownership (authors could self-verify pins and edit vote counts).
--  2. rental_leads: signed-in users only (logged-out inserts spammed vendors).
--  3. SECURITY DEFINER helpers (has_role, are_friends, is_*) are no longer
--     callable by anon (they revealed who is an admin and who is friends).
--  4. Per-IP daily quota for guests on the Mapbox-backed edge functions.

-- ─── 1. Moderation fields on pit_stops / road_reports ────────────────────────
-- A trigger, not column grants: admins use the same "authenticated" role, so a
-- column REVOKE would also stop /admin from verifying pins.
-- auth.uid() IS NULL = service role / migrations, which are trusted.

CREATE OR REPLACE FUNCTION public.protect_pit_stop_moderation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.upvotes := 0;
    NEW.is_verified := false;
    RETURN NEW;
  END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.upvotes IS DISTINCT FROM OLD.upvotes
     OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Only moderators can change verification, votes or ownership'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_pit_stop_moderation ON public.pit_stops;
CREATE TRIGGER protect_pit_stop_moderation
  BEFORE INSERT OR UPDATE ON public.pit_stops
  FOR EACH ROW EXECUTE FUNCTION public.protect_pit_stop_moderation();

-- Users can still hide their own report (is_active -> false); reactivating is
-- impossible for them anyway because RLS hides inactive rows from non-admins.
CREATE OR REPLACE FUNCTION public.protect_road_report_moderation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.upvotes := 0;
    NEW.is_active := true;
    RETURN NEW;
  END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.upvotes IS DISTINCT FROM OLD.upvotes
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Only moderators can change votes or ownership'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_road_report_moderation ON public.road_reports;
CREATE TRIGGER protect_road_report_moderation
  BEFORE INSERT OR UPDATE ON public.road_reports
  FOR EACH ROW EXECUTE FUNCTION public.protect_road_report_moderation();

-- ─── 2. rental_leads: signed-in users only ───────────────────────────────────
-- Also fixes drive_mode: the old check only allowed 'self'/'driver'/'any', but
-- the app (and the column default) use 'self-drive'/'with-driver', so every
-- lead insert from the website was rejected.
DROP POLICY IF EXISTS "Anyone can create rental leads" ON public.rental_leads;
CREATE POLICY "Signed-in users can create rental leads" ON public.rental_leads
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND char_length(btrim(vehicle_name)) BETWEEN 1 AND 120
    AND char_length(btrim(vehicle_id)) BETWEEN 1 AND 120
    AND char_length(btrim(booking_id)) BETWEEN 1 AND 120
    AND drive_mode = ANY (ARRAY['self-drive'::text, 'with-driver'::text, 'self'::text, 'driver'::text, 'any'::text])
    AND status = 'pending'::text
    AND claimed_by IS NULL
    AND claimed_at IS NULL
  );
ALTER POLICY "Users can update their own leads" ON public.rental_leads TO authenticated;
ALTER POLICY "Users can view their own leads" ON public.rental_leads TO authenticated;

-- ─── 3. Helper functions: not callable by anon ───────────────────────────────
-- First move the policies that call them, and apply to role "public", onto
-- "authenticated", so a signed-out query gets no rows instead of a
-- "permission denied for function" error. All are on private messaging tables.
ALTER POLICY "Friends can create conversations" ON public.conversations TO authenticated;
ALTER POLICY "Participants can send messages" ON public.direct_messages TO authenticated;
ALTER POLICY "Participants can view messages" ON public.direct_messages TO authenticated;
ALTER POLICY "Users can update their received messages (mark read)" ON public.direct_messages TO authenticated;
ALTER POLICY "Participants can send messages" ON public.trip_invite_messages TO authenticated;
ALTER POLICY "Participants can view messages" ON public.trip_invite_messages TO authenticated;

REVOKE EXECUTE ON FUNCTION
  public.has_role(uuid, app_role),
  public.are_friends(uuid, uuid),
  public.is_community_moderator(uuid, uuid),
  public.is_conversation_participant(uuid, uuid),
  public.is_trip_invite_participant(uuid, uuid)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.has_role(uuid, app_role),
  public.are_friends(uuid, uuid),
  public.is_community_moderator(uuid, uuid),
  public.is_conversation_participant(uuid, uuid),
  public.is_trip_invite_participant(uuid, uuid)
TO authenticated, service_role;

-- ─── 4. Guest (per-IP) daily quota ───────────────────────────────────────────
-- key = SHA-256 of the caller's IP (computed in _shared/guard.ts); raw IPs are
-- never stored. Service-only, like api_usage.
CREATE TABLE IF NOT EXISTS public.api_guest_usage (
  key text NOT NULL,
  fn text NOT NULL,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (key, fn, day)
);
ALTER TABLE public.api_guest_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_guest_usage FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_guest_quota(p_key text, p_fn text, p_limit integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  -- Old days are useless; prune them now and then to keep the table small.
  IF random() < 0.01 THEN
    DELETE FROM public.api_guest_usage WHERE day < (now() AT TIME ZONE 'utc')::date - 2;
  END IF;
  INSERT INTO public.api_guest_usage AS u (key, fn, day, count)
  VALUES (p_key, p_fn, (now() AT TIME ZONE 'utc')::date, 1)
  ON CONFLICT (key, fn, day) DO UPDATE SET count = u.count + 1
  RETURNING u.count INTO v_count;
  RETURN v_count <= p_limit;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_guest_quota(text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_guest_quota(text, text, integer) TO service_role;
