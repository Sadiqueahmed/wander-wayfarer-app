-- Messages: a fast inbox, a list order that follows new messages, and
-- read receipts that can't be abused to rewrite someone's message.
--
-- 1. my_conversations(): one row per chat with the last message and the
--    unread count. The app used to download every message of every chat.
-- 2. conversations.last_message_at now follows new messages. The app tried to
--    update it, but conversations has no UPDATE policy, so the update silently
--    did nothing and the list never re-sorted. Backfilled from real messages.
-- 3. The "mark read" UPDATE policy let the receiver change any column,
--    including the sender's text. A trigger now allows is_read false → true only.

/* ─── 1. last_message_at follows new messages ─── */

CREATE OR REPLACE FUNCTION public.touch_conversation_on_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE conversations
     SET last_message_at = GREATEST(COALESCE(last_message_at, NEW.created_at), NEW.created_at)
   WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.touch_conversation_on_message() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS direct_messages_touch_conversation ON public.direct_messages;
CREATE TRIGGER direct_messages_touch_conversation
  AFTER INSERT ON public.direct_messages
  FOR EACH ROW EXECUTE FUNCTION public.touch_conversation_on_message();

-- Backfill: chats with messages sort by their latest message.
UPDATE public.conversations c
   SET last_message_at = m.latest
  FROM (
    SELECT conversation_id, max(created_at) AS latest
      FROM public.direct_messages
     GROUP BY conversation_id
  ) m
 WHERE m.conversation_id = c.id
   AND c.last_message_at IS DISTINCT FROM m.latest;

/* ─── 2. Receivers may only mark a message read ─── */

CREATE OR REPLACE FUNCTION public.guard_direct_message_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Service role and SQL editor (no signed-in user) are not limited.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.content IS DISTINCT FROM OLD.content
     OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
     OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR (OLD.is_read AND NOT NEW.is_read) THEN
    RAISE EXCEPTION 'Only marking a message as read is allowed.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS direct_messages_guard_update ON public.direct_messages;
CREATE TRIGGER direct_messages_guard_update
  BEFORE UPDATE ON public.direct_messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_direct_message_update();

/* ─── 3. The inbox in one call ─── */

-- SECURITY INVOKER: RLS on conversations and direct_messages still decides
-- what the caller sees, so this can only return the caller's own chats.
CREATE OR REPLACE FUNCTION public.my_conversations()
RETURNS TABLE (
  id uuid,
  participant_1 uuid,
  participant_2 uuid,
  created_at timestamptz,
  last_message_at timestamptz,
  other_user_id uuid,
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
    c.participant_1,
    c.participant_2,
    c.created_at,
    COALESCE(lm.created_at, c.last_message_at, c.created_at) AS last_message_at,
    CASE WHEN c.participant_1 = auth.uid() THEN c.participant_2 ELSE c.participant_1 END AS other_user_id,
    lm.content,
    lm.sender_id,
    lm.is_read,
    lm.created_at,
    COALESCE(u.n, 0)::integer AS unread_count
  FROM conversations c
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
       AND NOT m.is_read
  ) u ON true
  WHERE auth.uid() IN (c.participant_1, c.participant_2)
  ORDER BY COALESCE(lm.created_at, c.last_message_at, c.created_at) DESC
$$;

REVOKE EXECUTE ON FUNCTION public.my_conversations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_conversations() TO authenticated;

-- Unread counts scan only unread rows.
CREATE INDEX IF NOT EXISTS idx_direct_messages_unread
  ON public.direct_messages (conversation_id)
  WHERE NOT is_read;
