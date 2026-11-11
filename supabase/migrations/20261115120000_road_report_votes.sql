-- P7.2: live road conditions.
--
-- * Road reports expire by type (the server sets expires_at; the app's copy of
--   these numbers is REPORT_TYPES in src/lib/roadReports.ts):
--   fog 6 h, "clear" 12 h, other hazard 24 h, landslide / closure 48 h,
--   construction 7 days. Before this, no insert set expires_at, so the home
--   page showed reports forever while /road hid them after 24 h.
-- * Riders confirm or clear reports: one vote per rider per report.
--   "Still there" keeps a report up for another full period. Two "cleared"
--   votes that outnumber "still there" hide it; the reporter's own "cleared"
--   hides it at once. Counts live on road_reports so the list needs no join.
-- * Only the vote trigger and admins can change the counts or the expiry.

/* ─── how long each type stays up ─── */

CREATE OR REPLACE FUNCTION public.road_report_ttl(report_type text)
RETURNS interval
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE report_type
    WHEN 'heavy_fog' THEN interval '6 hours'
    WHEN 'clear' THEN interval '12 hours'
    WHEN 'landslide' THEN interval '48 hours'
    WHEN 'road_closure' THEN interval '48 hours'
    WHEN 'construction' THEN interval '7 days'
    ELSE interval '24 hours'
  END;
$$;

/* ─── counts on the report ─── */

ALTER TABLE public.road_reports
  ADD COLUMN IF NOT EXISTS still_there_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cleared_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_confirmed_at timestamptz;

-- Old reports get the expiry they would have had. Runs as the migration
-- (auth.uid() IS NULL), which the moderation trigger lets through.
UPDATE public.road_reports
SET expires_at = created_at + public.road_report_ttl(report_type)
WHERE expires_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_road_reports_live
  ON public.road_reports (expires_at DESC) WHERE is_active;

/* ─── who may change what on a report ─── */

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
    NEW.still_there_count := 0;
    NEW.cleared_count := 0;
    NEW.last_confirmed_at := NULL;
    NEW.expires_at := now() + public.road_report_ttl(NEW.report_type);
    RETURN NEW;
  END IF;
  -- Set by road_report_vote_sync() for the length of its own update.
  IF current_setting('app.road_report_vote', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.upvotes IS DISTINCT FROM OLD.upvotes
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.still_there_count IS DISTINCT FROM OLD.still_there_count
     OR NEW.cleared_count IS DISTINCT FROM OLD.cleared_count
     OR NEW.last_confirmed_at IS DISTINCT FROM OLD.last_confirmed_at
     OR NEW.expires_at IS DISTINCT FROM OLD.expires_at THEN
    RAISE EXCEPTION 'Only moderators can change votes, expiry or ownership'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

/* ─── votes ─── */

CREATE TABLE IF NOT EXISTS public.road_report_votes (
  report_id uuid NOT NULL REFERENCES public.road_reports(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  vote text NOT NULL CHECK (vote IN ('still_there', 'cleared')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (report_id, user_id)
);

ALTER TABLE public.road_report_votes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.road_report_votes FROM anon;
REVOKE ALL ON public.road_report_votes FROM authenticated;
GRANT SELECT, DELETE ON public.road_report_votes TO authenticated;
GRANT INSERT (report_id, vote) ON public.road_report_votes TO authenticated;
GRANT UPDATE (vote) ON public.road_report_votes TO authenticated;

CREATE POLICY "Riders see their own road votes" ON public.road_report_votes
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Votes only on reports that are still up.
CREATE POLICY "Riders vote on live road reports" ON public.road_report_votes
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.road_reports r
      WHERE r.id = report_id AND r.is_active AND (r.expires_at IS NULL OR r.expires_at > now())
    )
  );

CREATE POLICY "Riders change their road votes" ON public.road_report_votes
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.road_reports r
      WHERE r.id = report_id AND r.is_active AND (r.expires_at IS NULL OR r.expires_at > now())
    )
  );

CREATE POLICY "Riders remove their road votes" ON public.road_report_votes
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.road_report_vote_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rid uuid := COALESCE(NEW.report_id, OLD.report_id);
  still integer;
  cleared integer;
  confirmed boolean := TG_OP <> 'DELETE' AND NEW.vote = 'still_there';
  owner_cleared boolean := false;
BEGIN
  SELECT count(*) FILTER (WHERE vote = 'still_there'), count(*) FILTER (WHERE vote = 'cleared')
    INTO still, cleared
  FROM public.road_report_votes WHERE report_id = rid;

  IF TG_OP <> 'DELETE' AND NEW.vote = 'cleared' THEN
    SELECT r.user_id = NEW.user_id INTO owner_cleared FROM public.road_reports r WHERE r.id = rid;
  END IF;

  PERFORM set_config('app.road_report_vote', 'on', true);
  UPDATE public.road_reports r SET
    still_there_count = still,
    cleared_count = cleared,
    last_confirmed_at = CASE WHEN confirmed THEN now() ELSE r.last_confirmed_at END,
    expires_at = CASE
      WHEN confirmed THEN GREATEST(COALESCE(r.expires_at, now()), now() + public.road_report_ttl(r.report_type))
      ELSE r.expires_at
    END,
    is_active = CASE
      WHEN owner_cleared OR (cleared >= 2 AND cleared > still) THEN false
      ELSE r.is_active
    END
  WHERE r.id = rid;
  PERFORM set_config('app.road_report_vote', 'off', true);

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.road_report_vote_sync() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS update_road_report_votes_updated_at ON public.road_report_votes;
CREATE TRIGGER update_road_report_votes_updated_at
  BEFORE UPDATE ON public.road_report_votes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS road_report_vote_sync ON public.road_report_votes;
CREATE TRIGGER road_report_vote_sync
  AFTER INSERT OR UPDATE OF vote OR DELETE ON public.road_report_votes
  FOR EACH ROW EXECUTE FUNCTION public.road_report_vote_sync();
