-- Beta feedback (M1 prep, 2026-11-17).
-- Signed-in riders send a bug, an idea or a "this info is wrong" note from
-- /feedback. The page, website or app, the build and the screen width come
-- along so they don't have to describe them. No location.
-- Only the sender and admins can read a row; admins mark it handled.
-- Signed-out visitors get an email link instead, so strangers can't fill this table.

CREATE TABLE public.feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('bug', 'idea', 'info', 'other')),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 2000),
  page text CHECK (page IS NULL OR (char_length(page) <= 300 AND page ~ '^/')),
  platform text CHECK (platform IS NULL OR platform IN ('web', 'android')),
  app_release text CHECK (app_release IS NULL OR char_length(app_release) <= 80),
  screen_width int CHECK (screen_width IS NULL OR screen_width BETWEEN 100 AND 10000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'handled')),
  handled_by uuid,
  handled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX feedback_open_idx ON public.feedback (created_at DESC) WHERE status = 'open';
CREATE INDEX feedback_user_idx ON public.feedback (user_id, created_at DESC);

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Senders see their feedback; admins see all" ON public.feedback
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Signed-in people send feedback" ON public.feedback
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins mark feedback handled" ON public.feedback
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

REVOKE ALL ON public.feedback FROM anon, authenticated;
GRANT SELECT ON public.feedback TO authenticated;
GRANT INSERT (kind, message, page, platform, app_release, screen_width) ON public.feedback TO authenticated;
GRANT UPDATE (status) ON public.feedback TO authenticated;

-- New rows: the sender is the caller, the status starts open, 20 a day at most.
CREATE OR REPLACE FUNCTION public.prepare_feedback()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to send feedback.' USING ERRCODE = '42501';
  END IF;
  IF (SELECT count(*) FROM feedback
      WHERE user_id = v_uid AND created_at > now() - interval '1 day') >= 20 THEN
    RAISE EXCEPTION 'You''ve sent a lot of feedback today. Thank you! Try again tomorrow.' USING ERRCODE = 'P0001';
  END IF;
  NEW.user_id := v_uid;
  NEW.message := btrim(NEW.message);
  NEW.status := 'open';
  NEW.handled_by := NULL;
  NEW.handled_at := NULL;
  NEW.created_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_prepare_feedback BEFORE INSERT ON public.feedback
  FOR EACH ROW EXECUTE FUNCTION public.prepare_feedback();

-- Status changes record who handled it and when.
CREATE OR REPLACE FUNCTION public.stamp_feedback_handled()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'handled' AND OLD.status IS DISTINCT FROM 'handled' THEN
    NEW.handled_by := auth.uid();
    NEW.handled_at := now();
  ELSIF NEW.status = 'open' THEN
    NEW.handled_by := NULL;
    NEW.handled_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_stamp_feedback_handled BEFORE UPDATE ON public.feedback
  FOR EACH ROW EXECUTE FUNCTION public.stamp_feedback_handled();
