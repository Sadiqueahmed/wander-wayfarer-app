-- Push for every bell notification (R1.12): web push and the Android app.
--
-- An AFTER INSERT trigger on notifications asks the send-notification-push
-- edge function to deliver it. pg_net is asynchronous, so the insert (and the
-- comment, join or event that made it) never waits for the push.
--
-- pushed_at: set by the edge function when it claims a row, so a notification
-- is pushed at most once. Signed-in people can't write it (they may only
-- update is_read, from 20261111120000_notifications_centre.sql).
--
-- The project URL is public (it's in the website's code); no secret is sent.

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS pushed_at timestamptz;

CREATE OR REPLACE FUNCTION public.push_new_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  BEGIN
    PERFORM net.http_post(
      url := 'https://kdzydvomvwttkegnpyhb.supabase.co/functions/v1/send-notification-push',
      body := jsonb_build_object('id', NEW.id),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 10000
    );
  EXCEPTION WHEN OTHERS THEN
    -- A push problem must never stop the notification itself.
    RAISE WARNING 'push_new_notification: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.push_new_notification() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS push_new_notification ON public.notifications;
-- "new-post" (someone you follow posted) stays in the bell only; skip the call.
CREATE TRIGGER push_new_notification
  AFTER INSERT ON public.notifications
  FOR EACH ROW
  WHEN (NEW.type <> 'new-post')
  EXECUTE FUNCTION public.push_new_notification();
