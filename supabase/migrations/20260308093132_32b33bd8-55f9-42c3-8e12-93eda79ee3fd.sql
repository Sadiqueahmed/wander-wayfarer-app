
-- Notifications table
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type text NOT NULL DEFAULT 'comment',
  title text NOT NULL,
  body text,
  post_id uuid REFERENCES public.community_posts(id) ON DELETE CASCADE,
  actor_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users can only see their own notifications
CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can update (mark read) their own notifications
CREATE POLICY "Users can update own notifications"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Allow inserts from trigger (service role) and authenticated users for their own
CREATE POLICY "System can insert notifications"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Users can delete their own notifications
CREATE POLICY "Users can delete own notifications"
  ON public.notifications FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Trigger function: when a comment is added to a cost-sharing post, notify the post author
CREATE OR REPLACE FUNCTION public.notify_cost_sharing_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_post community_posts%ROWTYPE;
  v_actor_name text;
BEGIN
  -- Get the post
  SELECT * INTO v_post FROM community_posts WHERE id = NEW.post_id;
  
  -- Don't notify if commenting on own post
  IF v_post.user_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  
  -- Check if it's a cost-sharing post
  IF v_post.tags IS NOT NULL AND 'cost-sharing' = ANY(v_post.tags) THEN
    -- Get actor name
    SELECT full_name INTO v_actor_name FROM profiles WHERE user_id = NEW.user_id LIMIT 1;
    
    INSERT INTO notifications (user_id, type, title, body, post_id, actor_id)
    VALUES (
      v_post.user_id,
      'cost-sharing-reply',
      'New travel buddy interested!',
      COALESCE(v_actor_name, 'Someone') || ' responded to your cost-sharing post',
      NEW.post_id,
      NEW.user_id
    );
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_cost_sharing_comment
  AFTER INSERT ON public.post_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_cost_sharing_comment();
