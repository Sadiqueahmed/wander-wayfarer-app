-- R1.45f: cafe convoys ("Sunday breakfast ride").
--
-- * A convoy now rides to a festival OR to a cafe: `destination_id` points at
--   a place of type 'cafe'. Exactly one of the two is set on a convoy; other
--   event kinds have neither.
-- * `pace` (easy / steady / quick) says how the convoy rides. Convoys only.
-- * A cafe ride can only go to a real cafe that hasn't closed for good.
-- * If an upcoming cafe ride is cancelled, going riders are sent to the cafe's
--   page (a festival convoy still goes to the festival, a club event to the club).
--
-- Depends on 20261231120000_cafe_stops.sql (cafe_details) and
-- 20261203120000_convoy_plan.sql (notify_event_cancelled below is copied from
-- it with only the link changed; community_events_before_write is copied from
-- 20261202120000_festival_convoys.sql with the cafe check added).
-- Additive: old clients keep working (they never send destination_id or pace).
-- Apply BEFORE the R1.45f code ships: it selects and writes both columns on every convoy.
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

/* ─── columns and what a row may hold ─── */

ALTER TABLE public.community_events
  ADD COLUMN destination_id uuid REFERENCES public.destinations(id),
  ADD COLUMN pace text;

ALTER TABLE public.community_events DROP CONSTRAINT community_events_convoy_festival_check;
ALTER TABLE public.community_events
  -- A convoy rides to one festival or one cafe; nothing else links to either.
  ADD CONSTRAINT community_events_convoy_target_check CHECK (
    (event_type = 'convoy' AND num_nonnulls(festival_id, destination_id) = 1)
    OR (event_type <> 'convoy' AND festival_id IS NULL AND destination_id IS NULL)
  ),
  ADD CONSTRAINT community_events_pace_check CHECK (
    pace IS NULL OR (event_type = 'convoy' AND pace IN ('easy', 'steady', 'quick'))
  );

CREATE INDEX IF NOT EXISTS community_events_destination_date_idx
  ON public.community_events (destination_id, event_date) WHERE destination_id IS NOT NULL;

GRANT INSERT (destination_id, pace) ON public.community_events TO authenticated;
GRANT UPDATE (destination_id, pace) ON public.community_events TO authenticated;

/* ─── checks on write: the festival is still on, the cafe is a cafe and open ─── */

CREATE OR REPLACE FUNCTION public.community_events_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.community_id IS NULL THEN
    IF (SELECT count(*) FROM community_events
        WHERE creator_id = NEW.creator_id AND community_id IS NULL
          AND created_at > now() - interval '1 day') >= 3 THEN
      RAISE EXCEPTION 'convoy_limit' USING ERRCODE = 'P0001',
        HINT = 'You can start up to 3 open convoys a day.';
    END IF;
  END IF;

  IF NEW.festival_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.festival_id IS DISTINCT FROM OLD.festival_id) THEN
    IF NOT EXISTS (
      SELECT 1 FROM northeast_events f
      WHERE f.id = NEW.festival_id AND f.is_published
        AND f.end_date >= (now() AT TIME ZONE 'Asia/Kolkata')::date
    ) THEN
      RAISE EXCEPTION 'festival_over' USING ERRCODE = 'P0001',
        HINT = 'Pick a festival that is still coming up.';
    END IF;
  END IF;

  IF NEW.destination_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.destination_id IS DISTINCT FROM OLD.destination_id) THEN
    IF NOT EXISTS (SELECT 1 FROM destinations d WHERE d.id = NEW.destination_id AND d.category = 'cafe')
       OR EXISTS (SELECT 1 FROM cafe_details c WHERE c.destination_id = NEW.destination_id AND c.status = 'closed_for_good') THEN
      RAISE EXCEPTION 'cafe_closed' USING ERRCODE = 'P0001',
        HINT = 'This cafe has closed, so a ride can''t go there.';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER community_events_before_write ON public.community_events;
CREATE TRIGGER community_events_before_write
  BEFORE INSERT OR UPDATE OF festival_id, destination_id ON public.community_events
  FOR EACH ROW EXECUTE FUNCTION public.community_events_before_write();

/* ─── a cancelled cafe ride points at the cafe ─── */

CREATE OR REPLACE FUNCTION public.notify_event_cancelled()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor uuid := coalesce(auth.uid(), OLD.creator_id);
  v_link text;
BEGIN
  IF coalesce(OLD.end_date, OLD.event_date) <= now() THEN
    RETURN OLD;
  END IF;
  -- The event page is going away: point at its club, festival or cafe instead.
  SELECT CASE WHEN OLD.community_id IS NOT NULL THEN '/community/' || OLD.community_id || '?tab=events'
              WHEN f.slug IS NOT NULL THEN '/festivals/' || f.slug || '#convoys'
              WHEN d.id IS NOT NULL THEN '/explore/' || coalesce(d.slug, d.id::text) || '#rides'
              ELSE '/community?tab=rides' END
    INTO v_link
    FROM (SELECT 1) one
    LEFT JOIN northeast_events f ON f.id = OLD.festival_id
    LEFT JOIN destinations d ON d.id = OLD.destination_id;

  INSERT INTO notifications (user_id, type, title, body, actor_id, link)
  SELECT r.user_id, 'event-cancelled',
    'Cancelled: ' || left(OLD.title, 80),
    'It was on ' || to_char(OLD.event_date AT TIME ZONE 'Asia/Kolkata', 'FMDy FMDD Mon, FMHH12:MI AM') || '.',
    v_actor,
    v_link
  FROM event_rsvps r
  WHERE r.event_id = OLD.id AND r.status = 'going' AND r.user_id <> v_actor;
  RETURN OLD;
END $$;

REVOKE ALL ON FUNCTION public.community_events_before_write(), public.notify_event_cancelled()
  FROM PUBLIC, anon, authenticated;

COMMIT;
