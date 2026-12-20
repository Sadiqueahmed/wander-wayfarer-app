-- N3b: every chat message is pushed (send-message-push), and riders get a
-- Messages switch in Settings → Notifications.
--
-- Apply AFTER send-message-push and push-action are deployed (the trigger calls
-- the function; before it exists the call just fails quietly).
--
-- Additive and safe for older app builds: a new nullable column on
-- direct_messages (their inserts and `select *` are unaffected), a new
-- notification_prefs column with a default, and a trigger that never blocks
-- the message itself.

/* ─── 1. The Messages switch ─── */

ALTER TABLE public.notification_prefs
  ADD COLUMN IF NOT EXISTS messages boolean NOT NULL DEFAULT true;

/* ─── 2. Pushed at most once ─── */

ALTER TABLE public.direct_messages
  ADD COLUMN IF NOT EXISTS pushed_at timestamptz;

/* ─── 3. A new message → send-message-push ─── */

CREATE OR REPLACE FUNCTION public.push_new_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  BEGIN
    PERFORM net.http_post(
      url := 'https://kdzydvomvwttkegnpyhb.supabase.co/functions/v1/send-message-push',
      body := jsonb_build_object('id', NEW.id),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 10000
    );
  EXCEPTION WHEN OTHERS THEN
    -- A push problem must never stop the message itself.
    RAISE WARNING 'push_new_message: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.push_new_message() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS push_new_message ON public.direct_messages;
CREATE TRIGGER push_new_message
  AFTER INSERT ON public.direct_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.push_new_message();
