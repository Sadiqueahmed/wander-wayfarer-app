-- R3.1 Group chats: one chat model for 1-to-1 and group chats.
--
-- Additive and safe for older app builds already on phones:
--   * 1-to-1 chats keep participant_1/participant_2, is_read and
--     my_conversations() exactly as before. Older builds never see groups
--     (their queries filter on the participant columns, which are NULL here).
--   * New: conversations.kind ('direct' | 'group') and title; a
--     conversation_members table (role, last_read_at); my_chats() for the new
--     inbox; RPCs to create, rename, add, remove and leave groups.
--   * Group unread counts come from conversation_members.last_read_at (one
--     row per person), not from is_read on each message.
--
-- Rules:
--   * Only via RPCs: you start a group with friends (are_friends), never with
--     someone blocked either way. Up to 50 people. 10 new groups a day.
--   * Admins rename, add (their own friends) and remove. Anyone can leave.
--     When the last admin leaves, the longest-standing member becomes admin;
--     when the last member leaves, the group is deleted.
--   * Messages in a group: members only (is_conversation_participant now also
--     reads conversation_members, so the existing direct_messages policies
--     cover groups). Leaving or being removed ends access to the history.

/* ─── 1. conversations: kind + title ─── */

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'direct',
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  -- Moves when someone joins or leaves a group, so members' apps hear about it
  -- through the conversations realtime feed (see section 7).
  ADD COLUMN IF NOT EXISTS members_changed_at timestamptz;

ALTER TABLE public.conversations ALTER COLUMN participant_1 DROP NOT NULL;
ALTER TABLE public.conversations ALTER COLUMN participant_2 DROP NOT NULL;

ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_kind_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_kind_check CHECK (kind IN ('direct', 'group'));

-- A 1-to-1 chat has both people and no title; a group has neither column and a title.
ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_shape_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_shape_check CHECK (
    (kind = 'direct' AND participant_1 IS NOT NULL AND participant_2 IS NOT NULL AND title IS NULL)
    OR (kind <> 'direct' AND participant_1 IS NULL AND participant_2 IS NULL
        AND title IS NOT NULL AND char_length(btrim(title)) BETWEEN 1 AND 60)
  );

CREATE INDEX IF NOT EXISTS idx_conversations_created_by ON public.conversations (created_by, created_at)
  WHERE kind = 'group';

/* ─── 2. conversation_members ─── */

CREATE TABLE IF NOT EXISTS public.conversation_members (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_conversation_members_user ON public.conversation_members (user_id);

ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;

-- Writes only through the functions below.
REVOKE ALL ON public.conversation_members FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.conversation_members TO authenticated;

-- SECURITY DEFINER so the members policy can ask about members without recursion.
CREATE OR REPLACE FUNCTION public.is_conversation_member(_user_id uuid, _conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM conversation_members
    WHERE conversation_id = _conversation_id AND user_id = _user_id
  )
$$;

REVOKE ALL ON FUNCTION public.is_conversation_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "Members see who is in their chats" ON public.conversation_members;
CREATE POLICY "Members see who is in their chats" ON public.conversation_members
  FOR SELECT TO authenticated
  USING (public.is_conversation_member(auth.uid(), conversation_id));

-- 1-to-1 chats: the two participants, or a group's members.
CREATE OR REPLACE FUNCTION public.is_conversation_participant(_user_id uuid, _conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM conversations
    WHERE id = _conversation_id
      AND (participant_1 = _user_id OR participant_2 = _user_id)
  ) OR EXISTS (
    SELECT 1 FROM conversation_members
    WHERE conversation_id = _conversation_id AND user_id = _user_id
  )
$$;

DROP POLICY IF EXISTS "Members can view group chats" ON public.conversations;
CREATE POLICY "Members can view group chats" ON public.conversations
  FOR SELECT TO authenticated
  USING (kind <> 'direct' AND public.is_conversation_member(auth.uid(), id));

/* ─── 3. 1-to-1 chats get member rows too (one model) ─── */

INSERT INTO public.conversation_members (conversation_id, user_id, role, joined_at, last_read_at)
SELECT c.id, p.user_id, 'member', c.created_at, now()
  FROM public.conversations c
 CROSS JOIN LATERAL (VALUES (c.participant_1), (c.participant_2)) AS p(user_id)
 WHERE c.kind = 'direct'
   AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id)
ON CONFLICT DO NOTHING;

-- New 1-to-1 chats (older builds insert them directly) get their two rows.
CREATE OR REPLACE FUNCTION public.add_direct_chat_members()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.kind = 'direct' THEN
    INSERT INTO conversation_members (conversation_id, user_id, joined_at)
    VALUES (NEW.id, NEW.participant_1, NEW.created_at), (NEW.id, NEW.participant_2, NEW.created_at)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.add_direct_chat_members() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS conversations_add_direct_members ON public.conversations;
CREATE TRIGGER conversations_add_direct_members
  AFTER INSERT ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.add_direct_chat_members();

/* ─── 4. A group never loses its last admin; an empty group is deleted ─── */

CREATE OR REPLACE FUNCTION public.after_group_member_left()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kind text;
BEGIN
  SELECT kind INTO v_kind FROM conversations WHERE id = OLD.conversation_id;
  IF v_kind IS DISTINCT FROM 'group' THEN
    RETURN OLD;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM conversation_members WHERE conversation_id = OLD.conversation_id) THEN
    DELETE FROM conversations WHERE id = OLD.conversation_id;
  ELSIF NOT EXISTS (
    SELECT 1 FROM conversation_members WHERE conversation_id = OLD.conversation_id AND role = 'admin'
  ) THEN
    UPDATE conversation_members SET role = 'admin'
     WHERE conversation_id = OLD.conversation_id
       AND user_id = (
         SELECT user_id FROM conversation_members
          WHERE conversation_id = OLD.conversation_id
          ORDER BY joined_at, user_id
          LIMIT 1
       );
  END IF;
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.after_group_member_left() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS conversation_members_after_delete ON public.conversation_members;
CREATE TRIGGER conversation_members_after_delete
  AFTER DELETE ON public.conversation_members
  FOR EACH ROW EXECUTE FUNCTION public.after_group_member_left();

/* ─── 5. Group functions ─── */

-- Up to 50 people in a group, you included.
CREATE OR REPLACE FUNCTION public.create_group_chat(p_title text, p_members uuid[])
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_ids uuid[];
  v_id uuid;
  v_other uuid;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_title) NOT BETWEEN 1 AND 60 THEN
    RAISE EXCEPTION 'bad_title' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(array_agg(DISTINCT m), '{}') INTO v_ids
    FROM unnest(coalesce(p_members, '{}')) AS m
   WHERE m IS NOT NULL AND m <> v_me;
  IF cardinality(v_ids) < 1 THEN
    RAISE EXCEPTION 'no_members' USING ERRCODE = '22023';
  END IF;
  IF cardinality(v_ids) > 49 THEN
    RAISE EXCEPTION 'too_many_members' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM conversations
       WHERE created_by = v_me AND kind = 'group' AND created_at > now() - interval '1 day') >= 10 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = '42501';
  END IF;
  FOREACH v_other IN ARRAY v_ids LOOP
    IF NOT are_friends(v_me, v_other) OR is_blocked_between(v_me, v_other) THEN
      RAISE EXCEPTION 'not_friends' USING ERRCODE = '42501';
    END IF;
  END LOOP;

  INSERT INTO conversations (kind, title, created_by, last_message_at)
  VALUES ('group', v_title, v_me, now())
  RETURNING id INTO v_id;

  INSERT INTO conversation_members (conversation_id, user_id, role)
  VALUES (v_id, v_me, 'admin');
  INSERT INTO conversation_members (conversation_id, user_id, role)
  SELECT v_id, m, 'member' FROM unnest(v_ids) AS m;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.group_admin_check(p_conversation uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM conversation_members cm
      JOIN conversations c ON c.id = cm.conversation_id
     WHERE cm.conversation_id = p_conversation
       AND cm.user_id = auth.uid()
       AND cm.role = 'admin'
       AND c.kind = 'group'
  ) THEN
    RAISE EXCEPTION 'not_admin' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.rename_group_chat(p_conversation uuid, p_title text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_title text := btrim(coalesce(p_title, ''));
BEGIN
  PERFORM group_admin_check(p_conversation);
  IF char_length(v_title) NOT BETWEEN 1 AND 60 THEN
    RAISE EXCEPTION 'bad_title' USING ERRCODE = '22023';
  END IF;
  UPDATE conversations SET title = v_title WHERE id = p_conversation;
END;
$$;

-- Admins add their own friends.
CREATE OR REPLACE FUNCTION public.add_group_members(p_conversation uuid, p_members uuid[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_ids uuid[];
  v_other uuid;
  v_added integer;
BEGIN
  PERFORM group_admin_check(p_conversation);
  -- Lock the group so two adds at once can't pass the 50 cap together.
  PERFORM 1 FROM conversations WHERE id = p_conversation FOR UPDATE;
  SELECT coalesce(array_agg(DISTINCT m), '{}') INTO v_ids
    FROM unnest(coalesce(p_members, '{}')) AS m
   WHERE m IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM conversation_members cm
                      WHERE cm.conversation_id = p_conversation AND cm.user_id = m);
  IF cardinality(v_ids) = 0 THEN
    RETURN 0;
  END IF;
  IF (SELECT count(*) FROM conversation_members WHERE conversation_id = p_conversation)
     + cardinality(v_ids) > 50 THEN
    RAISE EXCEPTION 'too_many_members' USING ERRCODE = '22023';
  END IF;
  FOREACH v_other IN ARRAY v_ids LOOP
    IF NOT are_friends(v_me, v_other) OR is_blocked_between(v_me, v_other) THEN
      RAISE EXCEPTION 'not_friends' USING ERRCODE = '42501';
    END IF;
  END LOOP;
  -- New members start with the history unread up to now: they see it, but
  -- only messages after they joined count as unread.
  INSERT INTO conversation_members (conversation_id, user_id, role, last_read_at)
  SELECT p_conversation, m, 'member', now() FROM unnest(v_ids) AS m
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_added = ROW_COUNT;
  RETURN v_added;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_group_member(p_conversation uuid, p_user uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM group_admin_check(p_conversation);
  IF p_user = auth.uid() THEN
    RAISE EXCEPTION 'use_leave' USING ERRCODE = '22023';
  END IF;
  DELETE FROM conversation_members WHERE conversation_id = p_conversation AND user_id = p_user;
END;
$$;

CREATE OR REPLACE FUNCTION public.leave_group_chat(p_conversation uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM conversations WHERE id = p_conversation AND kind = 'group') THEN
    RAISE EXCEPTION 'not_a_group' USING ERRCODE = '22023';
  END IF;
  DELETE FROM conversation_members WHERE conversation_id = p_conversation AND user_id = auth.uid();
END;
$$;

-- Server time, so a phone with a wrong clock can't skew unread counts.
CREATE OR REPLACE FUNCTION public.mark_chat_read(p_conversation uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE conversation_members SET last_read_at = now()
   WHERE conversation_id = p_conversation AND user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.create_group_chat(text, uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.group_admin_check(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rename_group_chat(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.add_group_members(uuid, uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remove_group_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.leave_group_chat(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_chat_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_group_chat(text, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rename_group_chat(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_group_members(uuid, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_group_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_group_chat(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_chat_read(uuid) TO authenticated;

/* ─── 6. The inbox: 1-to-1 and group chats in one call ─── */

-- SECURITY INVOKER: RLS still decides what the caller sees.
-- my_conversations() stays as it was for older app builds.
CREATE OR REPLACE FUNCTION public.my_chats()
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
  unread_count integer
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
    COALESCE(u.n, 0)::integer AS unread_count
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

-- Group unread counts scan a chat's messages by time.
-- (idx_direct_messages_conversation (conversation_id, created_at DESC) covers it.)

/* ─── 7. Realtime: being added to or removed from a group ─── */

-- conversation_members is deliberately NOT in the realtime publication:
-- realtime sends DELETE events to every subscriber regardless of RLS, which
-- would show anyone who left which group. Instead a join or leave touches the
-- group's conversations row; realtime filters UPDATEs by RLS, so only current
-- members (including the one just added) hear about it.
CREATE OR REPLACE FUNCTION public.touch_group_on_member_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE conversations SET members_changed_at = now()
   WHERE id = COALESCE(NEW.conversation_id, OLD.conversation_id)
     AND kind = 'group';
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.touch_group_on_member_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS conversation_members_touch_group ON public.conversation_members;
CREATE TRIGGER conversation_members_touch_group
  AFTER INSERT OR DELETE ON public.conversation_members
  FOR EACH ROW EXECUTE FUNCTION public.touch_group_on_member_change();
