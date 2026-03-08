
-- Trigger: create notification when friend request is sent
CREATE OR REPLACE FUNCTION public.notify_friend_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_sender_name text;
BEGIN
  -- On INSERT (new request sent)
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    SELECT full_name INTO v_sender_name FROM profiles WHERE user_id = NEW.sender_id LIMIT 1;
    
    INSERT INTO notifications (user_id, type, title, body, actor_id)
    VALUES (
      NEW.receiver_id,
      'friend-request',
      'New friend request!',
      COALESCE(v_sender_name, 'Someone') || ' sent you a friend request',
      NEW.sender_id
    );
  END IF;

  -- On UPDATE (request accepted)
  IF TG_OP = 'UPDATE' AND NEW.status = 'accepted' AND OLD.status = 'pending' THEN
    SELECT full_name INTO v_sender_name FROM profiles WHERE user_id = NEW.receiver_id LIMIT 1;
    
    INSERT INTO notifications (user_id, type, title, body, actor_id)
    VALUES (
      NEW.sender_id,
      'friend-accepted',
      'Friend request accepted!',
      COALESCE(v_sender_name, 'Someone') || ' accepted your friend request',
      NEW.receiver_id
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_friend_request_change
  AFTER INSERT OR UPDATE ON public.friend_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_friend_request();
