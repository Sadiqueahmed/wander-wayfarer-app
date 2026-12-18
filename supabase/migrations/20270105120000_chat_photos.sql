-- R3.3 Photo messages: a photo in any chat (1-to-1, group, convoy).
--
-- * A private `chat-photos` bucket. A photo lives at
--   <conversation_id>/<sender_id>/<uuid>.jpg|webp. Only the chat's people can
--   upload into a chat's folder (into their own sub-folder) and read from it;
--   leaving the chat ends access, like the messages. No public URLs: the app
--   asks for short-lived signed URLs.
-- * direct_messages.image_path (optional) points at the photo. It must sit in
--   that chat's folder and the sender's own sub-folder, so nobody can show
--   someone else's photo or one from another chat. It can't be changed later.
-- * `content` stays required, so older app builds show "📷 Photo" for a photo
--   sent without a caption (the server fills it in).
-- * Reports on a photo message carry the photo (content_reports.media_url
--   'chat-photos/<path>'); site admins can read a chat photo only once it has
--   been reported.
--
-- Depends on 20270103120000_group_chats.sql (is_conversation_participant reads
-- members) and 20261203120000_convoy_plan.sql (prepare_content_report below is
-- copied from it with only the message case changed).
-- Additive: older builds never send image_path. Apply after the deploy.
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

/* ─── 1. The bucket ─── */

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('chat-photos', 'chat-photos', false, 3145728, ARRAY['image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Whether you're in the chat a photo's folder belongs to. A folder name that
-- isn't a chat id is simply "no" (never a cast error).
CREATE OR REPLACE FUNCTION public.in_chat_folder(_folder text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR _folder IS NULL
     OR _folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN false;
  END IF;
  RETURN public.is_conversation_participant(auth.uid(), _folder::uuid);
END;
$$;

REVOKE ALL ON FUNCTION public.in_chat_folder(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.in_chat_folder(text) TO authenticated;

DROP POLICY IF EXISTS "Chat people upload photos to their chat" ON storage.objects;
CREATE POLICY "Chat people upload photos to their chat" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'chat-photos'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND public.in_chat_folder((storage.foldername(name))[1])
  );

DROP POLICY IF EXISTS "Chat people see their chat's photos" ON storage.objects;
CREATE POLICY "Chat people see their chat's photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'chat-photos'
    AND (
      public.in_chat_folder((storage.foldername(name))[1])
      OR (
        public.has_role(auth.uid(), 'admin'::app_role)
        AND EXISTS (SELECT 1 FROM public.content_reports r WHERE r.media_url = 'chat-photos/' || name)
      )
    )
  );

DROP POLICY IF EXISTS "Senders delete their own chat photos" ON storage.objects;
CREATE POLICY "Senders delete their own chat photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'chat-photos' AND (storage.foldername(name))[2] = auth.uid()::text);

/* ─── 2. Messages can carry a photo ─── */

ALTER TABLE public.direct_messages ADD COLUMN IF NOT EXISTS image_path text;

CREATE OR REPLACE FUNCTION public.direct_messages_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.image_path IS NOT NULL THEN
    IF NEW.image_path !~ ('^' || NEW.conversation_id::text || '/' || NEW.sender_id::text
                          || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|webp)$') THEN
      RAISE EXCEPTION 'bad_photo' USING ERRCODE = '22023';
    END IF;
    IF btrim(coalesce(NEW.content, '')) = '' THEN
      NEW.content := '📷 Photo';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.direct_messages_before_insert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS direct_messages_before_insert ON public.direct_messages;
CREATE TRIGGER direct_messages_before_insert
  BEFORE INSERT ON public.direct_messages
  FOR EACH ROW EXECUTE FUNCTION public.direct_messages_before_insert();

-- Receivers may still only mark a message read; the photo can't be swapped either.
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
     OR NEW.image_path IS DISTINCT FROM OLD.image_path
     OR (OLD.is_read AND NOT NEW.is_read) THEN
    RAISE EXCEPTION 'Only marking a message as read is allowed.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

/* ─── 3. Reports carry the photo ─── */

ALTER TABLE public.content_reports DROP CONSTRAINT IF EXISTS content_reports_media_url_check;
ALTER TABLE public.content_reports
  ADD CONSTRAINT content_reports_media_url_check
  CHECK (media_url IS NULL OR media_url ~ '^https://' OR media_url ~ '^chat-photos/');

CREATE OR REPLACE FUNCTION public.prepare_content_report()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_excerpt text;
  v_link text;
  v_media text;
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
      SELECT e.creator_id, concat_ws(' · ', e.title, e.description),
             CASE WHEN e.event_type = 'convoy' THEN '/convoys/' || e.id
                  ELSE '/community/' || e.community_id || '?tab=events' END
        INTO v_owner, v_excerpt, v_link
        FROM community_events e
        WHERE e.id = NEW.target_id;
    WHEN 'review' THEN
      SELECT r.user_id, r.body, '/stays/' || r.listing_id
        INTO v_owner, v_excerpt, v_link FROM listing_reviews r WHERE r.id = NEW.target_id;
    WHEN 'place' THEN
      SELECT d.added_by, concat_ws(' · ', d.name, d.description), '/explore/' || COALESCE(d.slug, d.id::text)
        INTO v_owner, v_excerpt, v_link FROM destinations d WHERE d.id = NEW.target_id;
    WHEN 'message' THEN
      -- A photo message carries its photo, so moderators can see what was sent.
      SELECT m.sender_id, m.content, NULL, CASE WHEN m.image_path IS NOT NULL THEN 'chat-photos/' || m.image_path END
        INTO v_owner, v_excerpt, v_link, v_media FROM direct_messages m WHERE m.id = NEW.target_id;
    WHEN 'story' THEN
      SELECT g.author_id, concat_ws(' · ', g.title, COALESCE(g.excerpt, left(g.content, 300))), '/stories/' || g.slug
        INTO v_owner, v_excerpt, v_link FROM guides g WHERE g.id = NEW.target_id AND g.is_published;
    WHEN 'trip_message' THEN
      -- Runs as the reporter: only chat participants can see the message.
      SELECT m.sender_id, m.content, '/community/post/' || ti.post_id
        INTO v_owner, v_excerpt, v_link
        FROM trip_invite_messages m JOIN trip_invites ti ON ti.id = m.trip_invite_id
        WHERE m.id = NEW.target_id;
    WHEN 'sos_message' THEN
      SELECT m.user_id, m.content, NULL
        INTO v_owner, v_excerpt, v_link FROM sos_chat_messages m WHERE m.id = NEW.target_id;
    WHEN 'moment' THEN
      SELECT s.user_id, s.caption, NULL, CASE WHEN s.media_url ~ '^https://' THEN s.media_url END
        INTO v_owner, v_excerpt, v_link, v_media FROM stories s WHERE s.id = NEW.target_id;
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
  NEW.media_url := v_media;
  RETURN NEW;
END;
$$;

COMMIT;
