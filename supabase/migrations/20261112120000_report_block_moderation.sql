-- P6.5: report, block and a moderation queue.
--
-- * `user_blocks`: anyone signed in can block another person. Between two
--   people where either blocked the other, the database hides posts, comments
--   and stories, refuses friend requests, follows, new conversations, messages
--   and comments, and drops notifications. Blocking also ends any friendship,
--   pending request and follows between them. Only the blocker sees the row.
-- * `content_reports`: report a post, comment, person, club, event, review,
--   place or message, with a reason. What was reported (owner, a short copy,
--   where it lives) is saved when the report is made, so it can still be
--   reviewed if it's edited or deleted. 20 reports a day per person; one per
--   person per thing.
-- * Admins work the queue with `resolve_report` (remove the content or
--   dismiss; every open report on the same thing closes together, and the
--   reporters hear back when something comes down) and `suspend_user`
--   (7 days, 30 days, permanent, or lift; signs them out everywhere).
--
-- Fixed on the way:
-- * Comments and post images on private-club posts were readable by anyone
--   (only the post itself was hidden). They now follow the post.
-- * Anyone could comment on a private-club post by its id.
-- * A notification about a private-club post (a friend's new post, a mention)
--   carried its text to people outside the club. Those are dropped now.
-- * "@Name" pinged up to 5 people sharing that name. It now pings only when
--   exactly one person matches, and reads at most 10 names per post.

/* ─── blocks ─── */

CREATE TABLE public.user_blocks (
  blocker_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT user_blocks_not_self CHECK (blocker_id <> blocked_id)
);
CREATE INDEX user_blocks_blocked_idx ON public.user_blocks (blocked_id, blocker_id);

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "People see who they blocked" ON public.user_blocks
  FOR SELECT TO authenticated USING (auth.uid() = blocker_id);
CREATE POLICY "People block others" ON public.user_blocks
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = blocker_id);
CREATE POLICY "People unblock" ON public.user_blocks
  FOR DELETE TO authenticated USING (auth.uid() = blocker_id);

REVOKE ALL ON public.user_blocks FROM anon, authenticated;
GRANT SELECT, DELETE ON public.user_blocks TO authenticated;
GRANT INSERT (blocked_id) ON public.user_blocks TO authenticated;

-- True when either person blocked the other. Null on either side = false,
-- so signed-out readers pass straight through.
CREATE OR REPLACE FUNCTION public.is_blocked_between(_a uuid, _b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _a IS NOT NULL AND _b IS NOT NULL AND _a <> _b AND EXISTS (
    SELECT 1 FROM user_blocks
    WHERE (blocker_id = _a AND blocked_id = _b) OR (blocker_id = _b AND blocked_id = _a)
  )
$$;
REVOKE ALL ON FUNCTION public.is_blocked_between(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_blocked_between(uuid, uuid) TO anon, authenticated;

-- Blocking ends the friendship, any pending request and follows both ways.
CREATE OR REPLACE FUNCTION public.after_user_block()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM friend_requests
  WHERE (sender_id = NEW.blocker_id AND receiver_id = NEW.blocked_id)
     OR (sender_id = NEW.blocked_id AND receiver_id = NEW.blocker_id);
  DELETE FROM user_follows
  WHERE (follower_id = NEW.blocker_id AND following_id = NEW.blocked_id)
     OR (follower_id = NEW.blocked_id AND following_id = NEW.blocker_id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_after_user_block AFTER INSERT ON public.user_blocks
  FOR EACH ROW EXECUTE FUNCTION public.after_user_block();

/* ─── what blocking hides and refuses ─── */

-- Posts
DROP POLICY IF EXISTS "Posts are visible unless in a private club" ON public.community_posts;
CREATE POLICY "Posts are visible unless in a private club or blocked" ON public.community_posts
  FOR SELECT TO anon, authenticated
  USING (
    ((community_id IS NULL) OR (auth.uid() = user_id) OR public.can_see_club(community_id))
    AND NOT public.is_blocked_between(auth.uid(), user_id)
  );

-- Comments follow their post (private clubs, blocks) and hide blocked people.
DROP POLICY IF EXISTS "Comments are viewable by everyone" ON public.post_comments;
CREATE POLICY "Comments are visible where the post is" ON public.post_comments
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM public.community_posts p WHERE p.id = post_comments.post_id)
    AND NOT public.is_blocked_between(auth.uid(), user_id)
  );

-- A reply must be to a comment on the same post, by someone not blocked
-- either way. (A function, because a comments policy can't read comments.)
CREATE OR REPLACE FUNCTION public.can_reply_to(_parent uuid, _post uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM post_comments c
    WHERE c.id = _parent AND c.post_id = _post AND NOT public.is_blocked_between(auth.uid(), c.user_id)
  )
$$;
REVOKE ALL ON FUNCTION public.can_reply_to(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_reply_to(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "Users can create comments" ON public.post_comments;
CREATE POLICY "Users comment on posts they can see" ON public.post_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.community_posts p WHERE p.id = post_comments.post_id)
    AND (parent_id IS NULL OR public.can_reply_to(parent_id, post_id))
  );

-- Post images follow their post.
DROP POLICY IF EXISTS "Post images are viewable by everyone" ON public.post_images;
CREATE POLICY "Post images are visible where the post is" ON public.post_images
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.community_posts p WHERE p.id = post_images.post_id));

-- 24-hour stories
DROP POLICY IF EXISTS "Active stories viewable by everyone" ON public.stories;
CREATE POLICY "Active stories are visible unless blocked" ON public.stories
  FOR SELECT TO anon, authenticated
  USING (expires_at > now() AND NOT public.is_blocked_between(auth.uid(), user_id));

-- Friend requests
DROP POLICY IF EXISTS "Users can send friend requests" ON public.friend_requests;
CREATE POLICY "Users send friend requests unless blocked" ON public.friend_requests
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = sender_id AND NOT public.is_blocked_between(sender_id, receiver_id));

-- Follows
DROP POLICY IF EXISTS "Users can follow others" ON public.user_follows;
CREATE POLICY "Users follow others unless blocked" ON public.user_follows
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = follower_id AND NOT public.is_blocked_between(follower_id, following_id));

-- Conversations and messages (old messages stay readable; nothing new goes through)
DROP POLICY IF EXISTS "Friends can create conversations" ON public.conversations;
CREATE POLICY "Friends start conversations unless blocked" ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (
    ((auth.uid() = participant_1) OR (auth.uid() = participant_2))
    AND public.are_friends(participant_1, participant_2)
    AND NOT public.is_blocked_between(participant_1, participant_2)
  );

DROP POLICY IF EXISTS "Participants can send messages" ON public.direct_messages;
CREATE POLICY "Participants send messages unless blocked" ON public.direct_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND public.is_conversation_participant(auth.uid(), conversation_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = direct_messages.conversation_id
        AND public.is_blocked_between(c.participant_1, c.participant_2)
    )
  );

/* ─── notifications: drop blocked senders and private-club leaks ─── */

CREATE OR REPLACE FUNCTION public.guard_notification()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.actor_id IS NOT NULL AND public.is_blocked_between(NEW.user_id, NEW.actor_id) THEN
    RETURN NULL;
  END IF;
  IF NEW.post_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM community_posts p JOIN communities c ON c.id = p.community_id
    WHERE p.id = NEW.post_id AND c.is_private AND NOT public.is_club_member(NEW.user_id, c.id)
  ) THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_guard_notification BEFORE INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.guard_notification();

/* ─── @mentions: only an exact, unique match ─── */

-- The one person whose name (spaces removed, any case) is this handle; null
-- when nobody or more than one person has it.
CREATE OR REPLACE FUNCTION public.mentioned_user(_handle text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN count(*) = 1 THEN (array_agg(user_id))[1] END
  FROM profiles
  WHERE lower(regexp_replace(COALESCE(full_name, ''), '\s+', '', 'g')) = lower(_handle)
$$;

CREATE OR REPLACE FUNCTION public.notify_post_mentions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_handle text;
  v_actor_name text;
  v_mentioned uuid;
BEGIN
  IF NEW.content IS NULL THEN RETURN NEW; END IF;
  SELECT full_name INTO v_actor_name FROM profiles WHERE user_id = NEW.user_id LIMIT 1;

  FOR v_handle IN
    SELECT DISTINCT lower(substring(m[1] from 2))
    FROM regexp_matches(NEW.content, '(@[A-Za-z0-9_]{2,40})', 'g') AS m
    LIMIT 10
  LOOP
    v_mentioned := public.mentioned_user(v_handle);
    IF v_mentioned IS NOT NULL AND v_mentioned <> NEW.user_id THEN
      INSERT INTO notifications (user_id, type, title, body, post_id, actor_id)
      VALUES (v_mentioned, 'mention',
        COALESCE(v_actor_name, 'Someone') || ' mentioned you',
        left(NEW.content, 120), NEW.id, NEW.user_id);
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_comment_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_handle text;
  v_actor_name text;
  v_mentioned uuid;
  v_post_author uuid;
BEGIN
  SELECT full_name INTO v_actor_name FROM profiles WHERE user_id = NEW.user_id LIMIT 1;
  SELECT user_id INTO v_post_author FROM community_posts WHERE id = NEW.post_id;

  IF v_post_author IS NOT NULL AND v_post_author <> NEW.user_id THEN
    INSERT INTO notifications (user_id, type, title, body, post_id, actor_id)
    VALUES (v_post_author, 'comment',
      COALESCE(v_actor_name, 'Someone') || ' commented on your post',
      left(NEW.content, 120), NEW.post_id, NEW.user_id);
  END IF;

  IF NEW.content IS NOT NULL THEN
    FOR v_handle IN
      SELECT DISTINCT lower(substring(m[1] from 2))
      FROM regexp_matches(NEW.content, '(@[A-Za-z0-9_]{2,40})', 'g') AS m
      LIMIT 10
    LOOP
      v_mentioned := public.mentioned_user(v_handle);
      IF v_mentioned IS NOT NULL AND v_mentioned <> NEW.user_id AND v_mentioned IS DISTINCT FROM v_post_author THEN
        INSERT INTO notifications (user_id, type, title, body, post_id, actor_id)
        VALUES (v_mentioned, 'mention',
          COALESCE(v_actor_name, 'Someone') || ' mentioned you in a comment',
          left(NEW.content, 120), NEW.post_id, NEW.user_id);
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

/* ─── reports ─── */

CREATE TABLE public.content_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL
    CHECK (target_type IN ('post', 'comment', 'user', 'club', 'event', 'review', 'place', 'message')),
  target_id uuid NOT NULL,
  reason text NOT NULL
    CHECK (reason IN ('spam', 'harassment', 'hate', 'sexual', 'violence', 'scam', 'false_info', 'other')),
  details text CHECK (details IS NULL OR char_length(details) <= 1000),
  -- Saved when the report is made:
  target_user_id uuid,
  excerpt text,
  target_link text CHECK (target_link IS NULL OR target_link ~ '^/[^/\\]'),
  -- Set by admins through resolve_report / suspend_user:
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'actioned', 'dismissed')),
  action text CHECK (action IS NULL OR action IN ('removed', 'suspended', 'dismissed')),
  resolution_note text CHECK (resolution_note IS NULL OR char_length(resolution_note) <= 500),
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_reports_once UNIQUE (reporter_id, target_type, target_id)
);
CREATE INDEX content_reports_open_idx ON public.content_reports (created_at DESC) WHERE status = 'open';
CREATE INDEX content_reports_target_idx ON public.content_reports (target_type, target_id);
CREATE INDEX content_reports_reporter_idx ON public.content_reports (reporter_id, created_at DESC);
CREATE INDEX content_reports_user_idx ON public.content_reports (target_user_id) WHERE target_user_id IS NOT NULL;

ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reporters see their reports; admins see all" ON public.content_reports
  FOR SELECT TO authenticated
  USING (auth.uid() = reporter_id OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Signed-in people report" ON public.content_reports
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);

REVOKE ALL ON public.content_reports FROM anon, authenticated;
GRANT SELECT ON public.content_reports TO authenticated;
GRANT INSERT (target_type, target_id, reason, details) ON public.content_reports TO authenticated;

-- Runs as the reporter, so they can only report what they can see.
CREATE OR REPLACE FUNCTION public.prepare_content_report()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_excerpt text;
  v_link text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to report.' USING ERRCODE = '42501';
  END IF;

  NEW.reporter_id := v_uid;
  NEW.status := 'open';
  NEW.action := NULL;
  NEW.resolution_note := NULL;
  NEW.resolved_by := NULL;
  NEW.resolved_at := NULL;
  NEW.created_at := now();
  NEW.details := NULLIF(btrim(NEW.details), '');

  IF (SELECT count(*) FROM content_reports
      WHERE reporter_id = v_uid AND created_at > now() - interval '1 day') >= 20 THEN
    RAISE EXCEPTION 'You''ve sent a lot of reports today. Try again tomorrow.' USING ERRCODE = 'P0001';
  END IF;

  CASE NEW.target_type
    WHEN 'post' THEN
      SELECT p.user_id, p.content, '/community/post/' || p.id
        INTO v_owner, v_excerpt, v_link FROM community_posts p WHERE p.id = NEW.target_id;
    WHEN 'comment' THEN
      SELECT c.user_id, c.content, '/community/post/' || c.post_id
        INTO v_owner, v_excerpt, v_link FROM post_comments c WHERE c.id = NEW.target_id;
    WHEN 'user' THEN
      SELECT p.user_id, concat_ws(' · ', p.full_name, p.bio), '/user/' || p.user_id
        INTO v_owner, v_excerpt, v_link FROM profiles p WHERE p.user_id = NEW.target_id;
    WHEN 'club' THEN
      SELECT c.creator_id, concat_ws(' · ', c.name, c.description), '/community/' || c.id
        INTO v_owner, v_excerpt, v_link FROM communities c WHERE c.id = NEW.target_id;
    WHEN 'event' THEN
      SELECT e.creator_id, concat_ws(' · ', e.title, e.description), '/community/' || e.community_id || '?tab=events'
        INTO v_owner, v_excerpt, v_link FROM community_events e WHERE e.id = NEW.target_id;
    WHEN 'review' THEN
      SELECT r.user_id, r.body, '/stays/' || r.listing_id
        INTO v_owner, v_excerpt, v_link FROM listing_reviews r WHERE r.id = NEW.target_id;
    WHEN 'place' THEN
      SELECT d.added_by, concat_ws(' · ', d.name, d.description), '/explore/' || COALESCE(d.slug, d.id::text)
        INTO v_owner, v_excerpt, v_link FROM destinations d WHERE d.id = NEW.target_id;
    WHEN 'message' THEN
      SELECT m.sender_id, m.content, NULL
        INTO v_owner, v_excerpt, v_link FROM direct_messages m WHERE m.id = NEW.target_id;
  END CASE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'We couldn''t find that. It may already be gone.' USING ERRCODE = 'P0002';
  END IF;
  IF v_owner = v_uid THEN
    RAISE EXCEPTION 'You can''t report your own.' USING ERRCODE = 'P0001';
  END IF;

  NEW.target_user_id := v_owner;
  NEW.excerpt := left(v_excerpt, 500);
  NEW.target_link := v_link;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_prepare_content_report BEFORE INSERT ON public.content_reports
  FOR EACH ROW EXECUTE FUNCTION public.prepare_content_report();

/* ─── admin actions ─── */

-- Remove the reported thing, or dismiss. Closes every open report on it.
CREATE OR REPLACE FUNCTION public.resolve_report(p_report uuid, p_action text, p_note text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r content_reports%ROWTYPE;
  v_closed integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can do this.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO r FROM content_reports WHERE id = p_report;
  IF NOT FOUND THEN RAISE EXCEPTION 'Report not found.' USING ERRCODE = 'P0002'; END IF;
  IF r.status <> 'open' THEN RAISE EXCEPTION 'This report was already handled.' USING ERRCODE = 'P0001'; END IF;

  IF p_action = 'remove' THEN
    CASE r.target_type
      WHEN 'post' THEN DELETE FROM community_posts WHERE id = r.target_id;
      WHEN 'comment' THEN DELETE FROM post_comments WHERE id = r.target_id;
      WHEN 'club' THEN DELETE FROM communities WHERE id = r.target_id;
      WHEN 'event' THEN DELETE FROM community_events WHERE id = r.target_id;
      WHEN 'review' THEN DELETE FROM listing_reviews WHERE id = r.target_id;
      WHEN 'place' THEN DELETE FROM destinations WHERE id = r.target_id;
      WHEN 'message' THEN DELETE FROM direct_messages WHERE id = r.target_id;
      WHEN 'user' THEN RAISE EXCEPTION 'A person can''t be removed. Suspend the account instead.' USING ERRCODE = 'P0001';
    END CASE;
  ELSIF p_action <> 'dismiss' THEN
    RAISE EXCEPTION 'Unknown action.' USING ERRCODE = '22023';
  END IF;

  WITH closed AS (
    UPDATE content_reports SET
      status = CASE WHEN p_action = 'remove' THEN 'actioned' ELSE 'dismissed' END,
      action = CASE WHEN p_action = 'remove' THEN 'removed' ELSE 'dismissed' END,
      resolution_note = left(NULLIF(btrim(p_note), ''), 500),
      resolved_by = auth.uid(),
      resolved_at = now()
    WHERE target_type = r.target_type AND target_id = r.target_id AND status = 'open'
    RETURNING reporter_id
  ), told AS (
    INSERT INTO notifications (user_id, type, title, body)
    SELECT reporter_id, 'report-actioned', 'We took down something you reported',
      'Thanks for helping keep TripWeave safe.'
    FROM closed WHERE p_action = 'remove'
    RETURNING 1
  )
  SELECT count(*) INTO v_closed FROM closed;
  RETURN v_closed;
END;
$$;

-- Suspend (7 / 30 days), ban (36500 days) or lift (0). Signs them out
-- everywhere; an access token already issued lasts until it expires (≤ 1 h).
-- With p_report, open reports on that same thing are closed as "suspended".
CREATE OR REPLACE FUNCTION public.suspend_user(p_user uuid, p_days integer, p_report uuid DEFAULT NULL)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_until timestamptz;
  r content_reports%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can do this.' USING ERRCODE = '42501';
  END IF;
  IF p_user = auth.uid() THEN
    RAISE EXCEPTION 'You can''t suspend yourself.' USING ERRCODE = 'P0001';
  END IF;
  IF public.has_role(p_user, 'admin'::app_role) THEN
    RAISE EXCEPTION 'Admins can''t be suspended here.' USING ERRCODE = 'P0001';
  END IF;
  IF p_days NOT IN (0, 7, 30, 36500) THEN
    RAISE EXCEPTION 'Unknown suspension length.' USING ERRCODE = '22023';
  END IF;

  v_until := CASE WHEN p_days = 0 THEN NULL ELSE now() + make_interval(days => p_days) END;
  UPDATE auth.users SET banned_until = v_until, updated_at = now() WHERE id = p_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found.' USING ERRCODE = 'P0002'; END IF;

  IF p_days > 0 THEN
    DELETE FROM auth.sessions WHERE user_id = p_user;
    DELETE FROM auth.refresh_tokens WHERE user_id = p_user::text;
  END IF;

  IF p_report IS NOT NULL AND p_days > 0 THEN
    SELECT * INTO r FROM content_reports WHERE id = p_report;
    IF FOUND THEN
      UPDATE content_reports SET status = 'actioned', action = 'suspended',
        resolved_by = auth.uid(), resolved_at = now()
      WHERE target_type = r.target_type AND target_id = r.target_id AND status = 'open';
    END IF;
  END IF;
  RETURN v_until;
END;
$$;

-- Who's suspended right now, for the admin page.
CREATE OR REPLACE FUNCTION public.admin_suspended_users()
RETURNS TABLE (user_id uuid, full_name text, avatar_url text, banned_until timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can do this.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT u.id, p.full_name, p.avatar_url, u.banned_until
    FROM auth.users u LEFT JOIN profiles p ON p.user_id = u.id
    WHERE u.banned_until > now()
    ORDER BY u.banned_until;
END;
$$;

/* ─── function access ─── */

-- Trigger functions aren't API calls.
REVOKE ALL ON FUNCTION public.after_user_block(), public.guard_notification(),
  public.prepare_content_report(), public.mentioned_user(text),
  public.notify_post_mentions(), public.notify_comment_activity()
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.resolve_report(uuid, text, text), public.suspend_user(uuid, integer, uuid),
  public.admin_suspended_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_report(uuid, text, text), public.suspend_user(uuid, integer, uuid),
  public.admin_suspended_users() TO authenticated;
