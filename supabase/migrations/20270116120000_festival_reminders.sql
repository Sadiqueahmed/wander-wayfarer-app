-- F2 Remind me: one reminder a rider asks for, two weeks before a festival.
--
--   - festival_reminders: the festivals a rider tapped the bell on. Own rows
--     only. Nothing is ever sent for a festival the rider didn't ask about.
--   - send_festival_reminders(): every morning at 09:00 IST, for each reminder
--     whose festival starts within 14 days (and hasn't started), writes one bell
--     notification (type festival-reminder, link to the festival) and marks it
--     sent. The existing notifications trigger pushes it, honouring the rider's
--     N1 switches and quiet hours (send-notification-push maps the type to
--     "rides"). A bell set closer than 14 days sends the next morning.
--
-- Additive, not file-dependent: the website and app only read/write the table.
-- Apply on its own with `db query`, never `db push`.

BEGIN;

CREATE TABLE IF NOT EXISTS public.festival_reminders (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.northeast_events(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  PRIMARY KEY (user_id, event_id)
);

CREATE INDEX IF NOT EXISTS festival_reminders_unsent_idx ON public.festival_reminders (event_id) WHERE sent_at IS NULL;

ALTER TABLE public.festival_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.festival_reminders FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.festival_reminders TO authenticated;

DROP POLICY IF EXISTS "Riders read their own festival reminders" ON public.festival_reminders;
CREATE POLICY "Riders read their own festival reminders" ON public.festival_reminders
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Riders set their own festival reminders" ON public.festival_reminders;
CREATE POLICY "Riders set their own festival reminders" ON public.festival_reminders
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND sent_at IS NULL);

DROP POLICY IF EXISTS "Riders clear their own festival reminders" ON public.festival_reminders;
CREATE POLICY "Riders clear their own festival reminders" ON public.festival_reminders
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.send_festival_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_count integer;
BEGIN
  WITH due AS (
    UPDATE public.festival_reminders r
       SET sent_at = now()
      FROM public.northeast_events e
     WHERE r.event_id = e.id
       AND r.sent_at IS NULL
       AND e.is_published
       AND e.start_date > v_today
       AND e.start_date <= v_today + 14
    RETURNING r.user_id, e.name, e.slug, e.venue, e.start_date, e.end_date
  )
  INSERT INTO public.notifications (user_id, type, title, body, link)
  SELECT
    d.user_id,
    'festival-reminder',
    d.name || CASE WHEN d.start_date - v_today = 14 THEN ' in 2 weeks' ELSE ' in ' || (d.start_date - v_today) || ' days' END,
    to_char(d.start_date, 'FMDD Mon')
      || CASE WHEN d.end_date > d.start_date THEN ' – ' || to_char(d.end_date, 'FMDD Mon') ELSE '' END
      || ' · ' || d.venue || '. Time to sort the permit and plan the ride.',
    '/festivals/' || d.slug
  FROM due d;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.send_festival_reminders() FROM PUBLIC, anon, authenticated;

-- 09:00 IST = 03:30 UTC.
SELECT cron.unschedule('festival-reminders') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'festival-reminders');
SELECT cron.schedule('festival-reminders', '30 3 * * *', 'SELECT public.send_festival_reminders()');

COMMIT;
