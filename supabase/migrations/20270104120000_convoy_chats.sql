-- R3.2 Convoy chat: every convoy has its own chat, on the R3.1 chat model.
--
-- * conversations.kind gains 'convoy'; a convoy chat points at its convoy
--   (event_id, one chat per convoy) and takes the convoy's title.
-- * The chat is made with the convoy (any app build, since a trigger does it).
--   Upcoming convoys, and ones that ended in the last day, get one now.
-- * Who's in it follows the RSVPs: saying Going adds you, Interested or
--   cancelling your RSVP takes you out (and you lose the history, like leaving
--   a group). The organiser is the chat's admin while they're going.
-- * There is nothing to manage in the chat itself: the group functions
--   (rename, add, remove, leave) only take kind 'group', so they refuse a
--   convoy chat. Renaming the convoy renames its chat; cancelling the convoy
--   deletes the chat and its messages.
-- * Old app builds never see convoy chats (their inbox reads participant_1/2).
--
-- Depends on 20270103120000_group_chats.sql (apply that first).
-- my_chats() gets an event_id column, so it is dropped and made again.
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

/* ─── 1. conversations: a convoy chat belongs to one convoy ─── */

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS event_id uuid REFERENCES public.community_events(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS conversations_event_id_key
  ON public.conversations (event_id) WHERE event_id IS NOT NULL;

ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_kind_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_kind_check CHECK (kind IN ('direct', 'group', 'convoy'));

-- Only a convoy chat has a convoy, and it always has one.
ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_event_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_event_check CHECK ((kind = 'convoy') = (event_id IS NOT NULL));

/* ─── 2. Making a convoy's chat ─── */

-- The chat's name: the convoy's title, cut to the 60 characters a chat allows.
CREATE OR REPLACE FUNCTION public.convoy_chat_title(p_title text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT coalesce(nullif(btrim(left(btrim(coalesce(p_title, '')), 60)), ''), 'Convoy')
$$;

-- Makes the chat (if it isn't there) and puts every going rider in it.
CREATE OR REPLACE FUNCTION public.ensure_convoy_chat(p_event uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event community_events%ROWTYPE;
  v_id uuid;
BEGIN
  SELECT * INTO v_event FROM community_events WHERE id = p_event;
  IF NOT FOUND OR v_event.event_type <> 'convoy' THEN
    RETURN NULL;
  END IF;

  SELECT id INTO v_id FROM conversations WHERE event_id = p_event;
  IF v_id IS NULL THEN
    INSERT INTO conversations (kind, title, created_by, event_id, created_at, last_message_at)
    VALUES ('convoy', convoy_chat_title(v_event.title), v_event.creator_id, p_event, v_event.created_at, v_event.created_at)
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      SELECT id INTO v_id FROM conversations WHERE event_id = p_event;
    END IF;
  END IF;

  INSERT INTO conversation_members (conversation_id, user_id, role, joined_at, last_read_at)
  SELECT v_id, r.user_id,
         CASE WHEN r.user_id = v_event.creator_id THEN 'admin' ELSE 'member' END,
         r.created_at, now()
    FROM event_rsvps r
   WHERE r.event_id = p_event AND r.status = 'going'
     AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = r.user_id)
  ON CONFLICT DO NOTHING;

  RETURN v_id;
END;
$$;

-- A new convoy gets its chat. Runs after club_event_creator_going (triggers
-- fire in name order), so the organiser is already going and joins it.
CREATE OR REPLACE FUNCTION public.convoy_chat_on_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.event_type = 'convoy' THEN
      PERFORM ensure_convoy_chat(NEW.id);
    END IF;
    RETURN NEW;
  END IF;

  -- No longer a convoy: its chat goes. Became a convoy: it gets one.
  IF OLD.event_type = 'convoy' AND NEW.event_type <> 'convoy' THEN
    DELETE FROM conversations WHERE event_id = NEW.id;
  ELSIF NEW.event_type = 'convoy' AND OLD.event_type IS DISTINCT FROM 'convoy' THEN
    PERFORM ensure_convoy_chat(NEW.id);
  ELSIF NEW.event_type = 'convoy' AND NEW.title IS DISTINCT FROM OLD.title THEN
    UPDATE conversations SET title = convoy_chat_title(NEW.title) WHERE event_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS community_events_convoy_chat ON public.community_events;
CREATE TRIGGER community_events_convoy_chat
  AFTER INSERT OR UPDATE OF title, event_type ON public.community_events
  FOR EACH ROW EXECUTE FUNCTION public.convoy_chat_on_event();

/* ─── 3. Going in, not going out ─── */

CREATE OR REPLACE FUNCTION public.convoy_chat_on_rsvp()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event uuid := COALESCE(NEW.event_id, OLD.event_id);
  v_user uuid := COALESCE(NEW.user_id, OLD.user_id);
  v_chat uuid;
  v_creator uuid;
BEGIN
  SELECT c.id, e.creator_id INTO v_chat, v_creator
    FROM conversations c JOIN community_events e ON e.id = c.event_id
   WHERE c.event_id = v_event;
  IF v_chat IS NULL THEN
    RETURN NULL;
  END IF;

  IF TG_OP <> 'DELETE' AND NEW.status = 'going' THEN
    -- A new rider sees the chat so far, none of it unread.
    INSERT INTO conversation_members (conversation_id, user_id, role, last_read_at)
    VALUES (v_chat, v_user, CASE WHEN v_user = v_creator THEN 'admin' ELSE 'member' END, now())
    ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM conversation_members WHERE conversation_id = v_chat AND user_id = v_user;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS event_rsvps_convoy_chat ON public.event_rsvps;
CREATE TRIGGER event_rsvps_convoy_chat
  AFTER INSERT OR UPDATE OF status OR DELETE ON public.event_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.convoy_chat_on_rsvp();

REVOKE ALL ON FUNCTION public.convoy_chat_title(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ensure_convoy_chat(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.convoy_chat_on_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.convoy_chat_on_rsvp() FROM PUBLIC, anon, authenticated;

/* ─── 4. Joins and leaves reach convoy chats' members too ─── */

-- Same as R3.1, for every chat that isn't 1-to-1.
CREATE OR REPLACE FUNCTION public.touch_group_on_member_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE conversations SET members_changed_at = now()
   WHERE id = COALESCE(NEW.conversation_id, OLD.conversation_id)
     AND kind <> 'direct';
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.touch_group_on_member_change() FROM PUBLIC, anon, authenticated;

/* ─── 5. The inbox knows which convoy a chat is for ─── */

DROP FUNCTION IF EXISTS public.my_chats();
CREATE FUNCTION public.my_chats()
RETURNS TABLE (
  id uuid,
  kind text,
  title text,
  participant_1 uuid,
  participant_2 uuid,
  created_at timestamptz,
  last_message_at timestamptz,
  other_user_id uuid,
  member_count integer,
  my_role text,
  last_message text,
  last_sender_id uuid,
  last_is_read boolean,
  last_created_at timestamptz,
  unread_count integer,
  event_id uuid
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.kind,
    c.title,
    c.participant_1,
    c.participant_2,
    c.created_at,
    COALESCE(lm.created_at, c.last_message_at, c.created_at) AS last_message_at,
    CASE WHEN c.kind = 'direct'
         THEN (CASE WHEN c.participant_1 = auth.uid() THEN c.participant_2 ELSE c.participant_1 END)
    END AS other_user_id,
    CASE WHEN c.kind = 'direct' THEN 2
         ELSE (SELECT count(*) FROM conversation_members x WHERE x.conversation_id = c.id)
    END::integer AS member_count,
    me.role AS my_role,
    lm.content,
    lm.sender_id,
    lm.is_read,
    lm.created_at,
    COALESCE(u.n, 0)::integer AS unread_count,
    c.event_id
  FROM conversations c
  LEFT JOIN conversation_members me
    ON me.conversation_id = c.id AND me.user_id = auth.uid()
  LEFT JOIN LATERAL (
    SELECT m.content, m.sender_id, m.is_read, m.created_at
      FROM direct_messages m
     WHERE m.conversation_id = c.id
     ORDER BY m.created_at DESC
     LIMIT 1
  ) lm ON true
  LEFT JOIN LATERAL (
    SELECT count(*) AS n
      FROM direct_messages m
     WHERE m.conversation_id = c.id
       AND m.sender_id <> auth.uid()
       AND (CASE WHEN c.kind = 'direct' THEN NOT m.is_read
                 ELSE m.created_at > me.last_read_at END)
  ) u ON true
  WHERE (c.kind = 'direct' AND auth.uid() IN (c.participant_1, c.participant_2))
     OR (c.kind <> 'direct' AND me.user_id IS NOT NULL)
  ORDER BY COALESCE(lm.created_at, c.last_message_at, c.created_at) DESC
$$;

REVOKE EXECUTE ON FUNCTION public.my_chats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_chats() TO authenticated;

/* ─── 6. Convoys that are on now or still to come get their chat ─── */

DO $$
BEGIN
  PERFORM public.ensure_convoy_chat(e.id)
     FROM public.community_events e
    WHERE e.event_type = 'convoy'
      AND coalesce(e.end_date, e.event_date) > now() - interval '1 day';
END $$;

COMMIT;
