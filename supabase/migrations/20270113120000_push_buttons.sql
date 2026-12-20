-- N3b-2: buttons on pushes. "I'm going" on a new club ride or convoy, "Accept"
-- on a friend request, pressed in the phone's tray (push-action function).
--
-- The push-action function holds a signed token naming the rider; it calls
-- these functions with the service role. Each one acts as that rider: it sets
-- the request's JWT claims for this transaction only, so auth.uid() inside the
-- existing checks (can_rsvp_event → can_see_club, the capacity trigger, the
-- friend notification trigger) sees that rider, and then does exactly what the
-- app does. Only the service role may call them.
--
-- Also: a club event's link now names the event (…?tab=events&event=<id>), so
-- its push knows which event "I'm going" is for. The app ignores the extra
-- parameter; convoy links are unchanged.
--
-- Additive. Apply before deploying the new send-notification-push and push-action.

/* ─── 1. Club event links name the event ─── */

CREATE OR REPLACE FUNCTION public.event_page_link(e community_events)
RETURNS text
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT CASE WHEN e.event_type = 'convoy' THEN '/convoys/' || e.id
              ELSE '/community/' || e.community_id || '?tab=events&event=' || e.id END
$$;

/* ─── 2. Act as one rider, for this transaction only ─── */

CREATE OR REPLACE FUNCTION public.push_act_as(p_user uuid)
RETURNS void
LANGUAGE sql
SET search_path = public
AS $$
  SELECT set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', p_user::text, true);
$$;

REVOKE ALL ON FUNCTION public.push_act_as(uuid) FROM PUBLIC, anon, authenticated;

/* ─── 3. "I'm going" ─── */

-- 'going' | 'full' | 'closed' (past, gone, or a private club you're not in)
CREATE OR REPLACE FUNCTION public.push_rsvp_going(p_user uuid, p_event uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.push_act_as(p_user);
  IF NOT public.can_rsvp_event(p_event) THEN
    RETURN 'closed';
  END IF;
  BEGIN
    INSERT INTO event_rsvps (event_id, user_id, status)
    VALUES (p_event, p_user, 'going')
    ON CONFLICT (event_id, user_id) DO UPDATE SET status = 'going';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'event_full' THEN
      RETURN 'full';
    END IF;
    RAISE;
  END;
  -- The bell's notice about it is done with.
  UPDATE notifications SET is_read = true
   WHERE user_id = p_user AND type = 'club-event' AND is_read = false
     AND (link = '/convoys/' || p_event OR link LIKE '%event=' || p_event);
  RETURN 'going';
END;
$$;

REVOKE ALL ON FUNCTION public.push_rsvp_going(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.push_rsvp_going(uuid, uuid) TO service_role;

/* ─── 4. "Accept" a friend request ─── */

-- 'accepted' | 'gone' (withdrawn, already answered, or blocked)
CREATE OR REPLACE FUNCTION public.push_accept_friend(p_user uuid, p_sender uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_done integer;
BEGIN
  PERFORM public.push_act_as(p_user);
  IF public.is_blocked_between(p_user, p_sender) THEN
    RETURN 'gone';
  END IF;
  -- Same as the app: the receiver marks it accepted; the trigger tells the sender.
  UPDATE friend_requests SET status = 'accepted'
   WHERE sender_id = p_sender AND receiver_id = p_user AND status = 'pending';
  GET DIAGNOSTICS v_done = ROW_COUNT;
  UPDATE notifications SET is_read = true
   WHERE user_id = p_user AND type = 'friend-request' AND actor_id = p_sender AND is_read = false;
  RETURN CASE WHEN v_done > 0 THEN 'accepted' ELSE 'gone' END;
END;
$$;

REVOKE ALL ON FUNCTION public.push_accept_friend(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.push_accept_friend(uuid, uuid) TO service_role;
