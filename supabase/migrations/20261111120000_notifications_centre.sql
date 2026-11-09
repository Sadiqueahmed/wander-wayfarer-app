-- P6.3: notifications centre.
--
-- * `link`: where a notification opens in the app. Only in-app paths
--   ("/community/…"), never another site. Rows without one get a link worked
--   out in the app from type / post_id / actor_id.
-- * An index for "my latest notifications" and "how many unread".
-- * Grants: anon had every privilege on the table (RLS kept rows safe, but
--   there's no reason for it). Signed-in people now read, delete, and change
--   only `is_read` on their own rows; nobody writes the text or the link.
-- * A comment on a cost-sharing post sent the author two notifications (the
--   old cost-sharing trigger and the general comment one). The old one goes.
-- * New, for clubs (P6.2 follow-ups): a join request tells the club's admins,
--   an approval tells the member, and a new event tells the club's members.
-- * A host's reply to a review now links to the listing.

/* ─── table ─── */

ALTER TABLE public.notifications
  ADD COLUMN link text,
  ADD CONSTRAINT notifications_link_check
    CHECK (link IS NULL OR (link ~ '^/[^/\\]' AND char_length(link) <= 300));

CREATE INDEX IF NOT EXISTS notifications_user_created_idx
  ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
  ON public.notifications (user_id) WHERE NOT is_read;

REVOKE ALL ON public.notifications FROM anon, authenticated;
GRANT SELECT, DELETE ON public.notifications TO authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;

DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

/* ─── duplicate on cost-sharing comments ─── */

DROP TRIGGER IF EXISTS on_cost_sharing_comment ON public.post_comments;
DROP FUNCTION IF EXISTS public.notify_cost_sharing_comment();

-- Trigger functions aren't API calls.
REVOKE ALL ON FUNCTION public.notify_comment_activity(), public.notify_friends_new_post(),
  public.notify_post_mentions(), public.notify_host_of_enquiry()
  FROM PUBLIC, anon, authenticated;

/* ─── clubs ─── */

-- Someone asks to join a private club: tell its admins.
-- Someone is approved: tell them.
CREATE OR REPLACE FUNCTION public.notify_club_membership()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_club communities%ROWTYPE;
  v_name text;
BEGIN
  SELECT * INTO v_club FROM communities WHERE id = NEW.community_id;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    SELECT full_name INTO v_name FROM profiles WHERE user_id = NEW.user_id;
    INSERT INTO notifications (user_id, type, title, body, actor_id, link)
    SELECT m.user_id, 'club-request',
      coalesce(nullif(btrim(v_name), ''), 'Someone') || ' asked to join ' || v_club.name,
      'Approve or decline from the club''s Members tab.',
      NEW.user_id,
      '/community/' || v_club.id || '?tab=members'
    FROM community_members m
    WHERE m.community_id = NEW.community_id AND m.status = 'approved' AND m.role = 'admin'
      AND m.user_id <> NEW.user_id;
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status = 'approved' THEN
    INSERT INTO notifications (user_id, type, title, body, actor_id, link)
    VALUES (NEW.user_id, 'club-approved',
      'You''re in ' || v_club.name,
      'Your request to join was approved. See what''s coming up.',
      auth.uid(),
      '/community/' || v_club.id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER club_members_notify
  AFTER INSERT OR UPDATE OF status ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.notify_club_membership();

-- A new event: tell the club's members (not the person who made it).
CREATE OR REPLACE FUNCTION public.notify_club_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_club text;
  v_kind text;
BEGIN
  SELECT name INTO v_club FROM communities WHERE id = NEW.community_id;
  v_kind := CASE NEW.event_type
    WHEN 'ride' THEN 'ride' WHEN 'meetup' THEN 'meetup' WHEN 'trek' THEN 'trek'
    WHEN 'cleanup' THEN 'clean-up' ELSE 'event' END;
  INSERT INTO notifications (user_id, type, title, body, actor_id, link)
  SELECT m.user_id, 'club-event',
    'New ' || v_kind || ' in ' || coalesce(v_club, 'your club') || ': ' || left(NEW.title, 80),
    to_char(NEW.event_date AT TIME ZONE 'Asia/Kolkata', 'FMDy FMDD Mon, FMHH12:MI AM')
      || coalesce(' · ' || nullif(btrim(NEW.location), ''), ''),
    NEW.creator_id,
    '/community/' || NEW.community_id || '?tab=events'
  FROM community_members m
  WHERE m.community_id = NEW.community_id AND m.status = 'approved' AND m.user_id <> NEW.creator_id;
  RETURN NEW;
END $$;
CREATE TRIGGER club_events_notify
  AFTER INSERT ON public.community_events
  FOR EACH ROW EXECUTE FUNCTION public.notify_club_event();

REVOKE ALL ON FUNCTION public.notify_club_membership(), public.notify_club_event()
  FROM PUBLIC, anon, authenticated;

/* ─── review replies link to the listing ─── */

CREATE OR REPLACE FUNCTION public.reply_to_listing_review(p_review uuid, p_reply text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.listing_reviews;
  listing public.stays;
  reply text := nullif(btrim(coalesce(p_reply, '')), '');
BEGIN
  SELECT * INTO r FROM public.listing_reviews WHERE id = p_review FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That review no longer exists.';
  END IF;
  SELECT * INTO listing FROM public.stays WHERE id = r.listing_id;
  IF listing.owner_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Only the listing''s host can reply.' USING ERRCODE = '42501';
  END IF;
  IF char_length(reply) > 1000 THEN
    RAISE EXCEPTION 'Keep the reply under 1,000 characters.';
  END IF;

  UPDATE public.listing_reviews
  SET host_reply = reply, host_replied_at = CASE WHEN reply IS NULL THEN NULL ELSE now() END
  WHERE id = r.id;

  -- Tell the traveller the first time the host answers.
  IF reply IS NOT NULL AND r.host_reply IS NULL THEN
    INSERT INTO public.notifications (user_id, type, title, body, link)
    VALUES (r.user_id, 'review-reply', listing.name || ' replied to your review', left(reply, 140),
      '/stays/' || listing.id);
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.reply_to_listing_review(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reply_to_listing_review(uuid, text) TO authenticated;
