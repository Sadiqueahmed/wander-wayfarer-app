
-- Notify friends when a user creates a new community post
CREATE OR REPLACE FUNCTION public.notify_friends_new_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_author_name text;
  v_preview text;
BEGIN
  SELECT full_name INTO v_author_name FROM profiles WHERE user_id = NEW.user_id LIMIT 1;
  v_preview := left(COALESCE(NEW.content, ''), 80);

  INSERT INTO notifications (user_id, type, title, body, post_id, actor_id)
  SELECT
    CASE WHEN fr.sender_id = NEW.user_id THEN fr.receiver_id ELSE fr.sender_id END,
    'new-post',
    COALESCE(v_author_name, 'A friend') || ' shared a new post',
    v_preview,
    NEW.id,
    NEW.user_id
  FROM friend_requests fr
  WHERE fr.status = 'accepted'
    AND (fr.sender_id = NEW.user_id OR fr.receiver_id = NEW.user_id);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_friends_new_post ON community_posts;
CREATE TRIGGER trg_notify_friends_new_post
AFTER INSERT ON community_posts
FOR EACH ROW EXECUTE FUNCTION public.notify_friends_new_post();

-- Notify users mentioned (@username via full_name match) in a post
CREATE OR REPLACE FUNCTION public.notify_post_mentions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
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
  LOOP
    FOR v_mentioned IN
      SELECT user_id FROM profiles
      WHERE lower(regexp_replace(COALESCE(full_name,''), '\s+', '', 'g')) = v_handle
      LIMIT 5
    LOOP
      IF v_mentioned <> NEW.user_id THEN
        INSERT INTO notifications (user_id, type, title, body, post_id, actor_id)
        VALUES (v_mentioned, 'mention',
          COALESCE(v_actor_name,'Someone') || ' mentioned you',
          left(NEW.content, 120), NEW.id, NEW.user_id);
      END IF;
    END LOOP;
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_post_mentions ON community_posts;
CREATE TRIGGER trg_notify_post_mentions
AFTER INSERT ON community_posts
FOR EACH ROW EXECUTE FUNCTION public.notify_post_mentions();

-- Notify users mentioned in a comment (and notify the post author of any comment)
CREATE OR REPLACE FUNCTION public.notify_comment_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_handle text;
  v_actor_name text;
  v_mentioned uuid;
  v_post_author uuid;
BEGIN
  SELECT full_name INTO v_actor_name FROM profiles WHERE user_id = NEW.user_id LIMIT 1;
  SELECT user_id INTO v_post_author FROM community_posts WHERE id = NEW.post_id;

  -- Notify post author (skip self)
  IF v_post_author IS NOT NULL AND v_post_author <> NEW.user_id THEN
    INSERT INTO notifications (user_id, type, title, body, post_id, actor_id)
    VALUES (v_post_author, 'comment',
      COALESCE(v_actor_name,'Someone') || ' commented on your post',
      left(NEW.content, 120), NEW.post_id, NEW.user_id);
  END IF;

  -- Notify mentions
  IF NEW.content IS NOT NULL THEN
    FOR v_handle IN
      SELECT DISTINCT lower(substring(m[1] from 2))
      FROM regexp_matches(NEW.content, '(@[A-Za-z0-9_]{2,40})', 'g') AS m
    LOOP
      FOR v_mentioned IN
        SELECT user_id FROM profiles
        WHERE lower(regexp_replace(COALESCE(full_name,''), '\s+', '', 'g')) = v_handle
        LIMIT 5
      LOOP
        IF v_mentioned <> NEW.user_id AND v_mentioned <> v_post_author THEN
          INSERT INTO notifications (user_id, type, title, body, post_id, actor_id)
          VALUES (v_mentioned, 'mention',
            COALESCE(v_actor_name,'Someone') || ' mentioned you in a comment',
            left(NEW.content, 120), NEW.post_id, NEW.user_id);
        END IF;
      END LOOP;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_comment_activity ON post_comments;
CREATE TRIGGER trg_notify_comment_activity
AFTER INSERT ON post_comments
FOR EACH ROW EXECUTE FUNCTION public.notify_comment_activity();
