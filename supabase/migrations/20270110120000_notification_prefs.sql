-- N1 Notification controls: what each rider wants pushed, and when.
--
--   - notification_prefs: one row per rider (no row = everything on, no quiet
--     hours). Groups the rider can switch off: rides & convoys, community,
--     listings (hosts), ride ideas (N2's nudges). Safety (SOS, the group's
--     ride alerts, moderation results) has no switch: it always comes.
--     Quiet hours are minutes after midnight in India time (0–1439); a push in
--     them still arrives, but silently. SOS ignores them.
--   - Calm titles: a BEFORE INSERT trigger drops trailing "!" from every new
--     notification title ("New friend request!" → "New friend request"), so the
--     bell and the push read the same, whichever trigger made the row. Existing
--     rows are fixed once.
--
-- send-notification-push reads the prefs with the service role and treats a
-- missing table or row as "all on", so the function and this migration can go
-- live in either order. Additive. Apply on its own with `db query`, never `db push`.

BEGIN;

CREATE TABLE IF NOT EXISTS public.notification_prefs (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  rides boolean NOT NULL DEFAULT true,
  community boolean NOT NULL DEFAULT true,
  listings boolean NOT NULL DEFAULT true,
  ride_ideas boolean NOT NULL DEFAULT true,
  quiet_start smallint CHECK (quiet_start IS NULL OR quiet_start BETWEEN 0 AND 1439),
  quiet_end smallint CHECK (quiet_end IS NULL OR quiet_end BETWEEN 0 AND 1439),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Both ends or neither.
  CHECK ((quiet_start IS NULL) = (quiet_end IS NULL))
);

ALTER TABLE public.notification_prefs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notification_prefs FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.notification_prefs TO authenticated;

DROP POLICY IF EXISTS "Riders read their own notification prefs" ON public.notification_prefs;
CREATE POLICY "Riders read their own notification prefs" ON public.notification_prefs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Riders add their own notification prefs" ON public.notification_prefs;
CREATE POLICY "Riders add their own notification prefs" ON public.notification_prefs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Riders change their own notification prefs" ON public.notification_prefs;
CREATE POLICY "Riders change their own notification prefs" ON public.notification_prefs
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

/* ─── calm titles ─── */

CREATE OR REPLACE FUNCTION public.calm_notification_title()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.title := regexp_replace(COALESCE(NEW.title, ''), '\s*!+\s*$', '');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notifications_calm_title ON public.notifications;
CREATE TRIGGER notifications_calm_title
  BEFORE INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.calm_notification_title();

UPDATE public.notifications
SET title = regexp_replace(title, '\s*!+\s*$', '')
WHERE title ~ '!\s*$';

COMMIT;
