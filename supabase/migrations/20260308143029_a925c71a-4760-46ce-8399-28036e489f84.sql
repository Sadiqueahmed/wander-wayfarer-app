
-- Trigger to notify organizer when someone requests to join their trip invite
CREATE OR REPLACE FUNCTION public.notify_trip_join_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_organizer_id uuid;
  v_post_id uuid;
  v_requester_name text;
BEGIN
  -- Get the organizer (post author) and post_id via trip_invites
  SELECT cp.user_id, cp.id INTO v_organizer_id, v_post_id
  FROM trip_invites ti
  JOIN community_posts cp ON cp.id = ti.post_id
  WHERE ti.id = NEW.trip_invite_id;

  -- Don't notify yourself
  IF v_organizer_id = NEW.requester_id THEN
    RETURN NEW;
  END IF;

  -- Get requester name
  SELECT full_name INTO v_requester_name FROM profiles WHERE user_id = NEW.requester_id LIMIT 1;

  INSERT INTO notifications (user_id, type, title, body, post_id, actor_id)
  VALUES (
    v_organizer_id,
    'trip-join-request',
    'New trip join request!',
    COALESCE(v_requester_name, 'Someone') || ' wants to join your trip',
    v_post_id,
    NEW.requester_id
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notify_trip_join_request
  AFTER INSERT ON public.trip_join_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_trip_join_request();
