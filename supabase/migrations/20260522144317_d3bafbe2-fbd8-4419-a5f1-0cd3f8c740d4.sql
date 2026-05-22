
-- ============ STORIES ============
CREATE TABLE public.stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  media_url text NOT NULL,
  media_type text NOT NULL DEFAULT 'image',
  caption text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);
CREATE INDEX idx_stories_expires ON public.stories(expires_at);
CREATE INDEX idx_stories_user ON public.stories(user_id, created_at DESC);
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active stories viewable by everyone"
  ON public.stories FOR SELECT USING (expires_at > now());
CREATE POLICY "Users can create own stories"
  ON public.stories FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own stories"
  ON public.stories FOR DELETE USING (auth.uid() = user_id);

CREATE TABLE public.story_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  viewer_id uuid NOT NULL,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(story_id, viewer_id)
);
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Story views viewable by everyone"
  ON public.story_views FOR SELECT USING (true);
CREATE POLICY "Users can record own story views"
  ON public.story_views FOR INSERT WITH CHECK (auth.uid() = viewer_id);

-- ============ POST REACTIONS ============
CREATE TABLE public.post_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL,
  user_id uuid NOT NULL,
  reaction_type text NOT NULL CHECK (reaction_type IN ('heart','fire','wow','pray','laugh','mind')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(post_id, user_id)
);
CREATE INDEX idx_post_reactions_post ON public.post_reactions(post_id);
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reactions viewable by everyone"
  ON public.post_reactions FOR SELECT USING (true);
CREATE POLICY "Users can add own reactions"
  ON public.post_reactions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own reactions"
  ON public.post_reactions FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can remove own reactions"
  ON public.post_reactions FOR DELETE USING (auth.uid() = user_id);

-- ============ POLLS ============
CREATE TABLE public.post_polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL UNIQUE,
  question text NOT NULL,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.post_polls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Polls viewable by everyone"
  ON public.post_polls FOR SELECT USING (true);
CREATE POLICY "Post authors can create polls"
  ON public.post_polls FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM community_posts cp WHERE cp.id = post_id AND cp.user_id = auth.uid())
  );

CREATE TABLE public.post_poll_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.post_polls(id) ON DELETE CASCADE,
  label text NOT NULL,
  display_order int NOT NULL DEFAULT 0
);
CREATE INDEX idx_poll_options_poll ON public.post_poll_options(poll_id);
ALTER TABLE public.post_poll_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Poll options viewable by everyone"
  ON public.post_poll_options FOR SELECT USING (true);
CREATE POLICY "Poll authors can add options"
  ON public.post_poll_options FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM post_polls pp
      JOIN community_posts cp ON cp.id = pp.post_id
      WHERE pp.id = poll_id AND cp.user_id = auth.uid()
    )
  );

CREATE TABLE public.post_poll_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.post_polls(id) ON DELETE CASCADE,
  option_id uuid NOT NULL REFERENCES public.post_poll_options(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(poll_id, user_id)
);
CREATE INDEX idx_poll_votes_option ON public.post_poll_votes(option_id);
ALTER TABLE public.post_poll_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Poll votes viewable by everyone"
  ON public.post_poll_votes FOR SELECT USING (true);
CREATE POLICY "Users can cast own votes"
  ON public.post_poll_votes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can change own vote"
  ON public.post_poll_votes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can remove own vote"
  ON public.post_poll_votes FOR DELETE USING (auth.uid() = user_id);

-- ============ USER STREAKS ============
CREATE TABLE public.user_streaks (
  user_id uuid PRIMARY KEY,
  current_streak int NOT NULL DEFAULT 0,
  longest_streak int NOT NULL DEFAULT 0,
  last_check_in date,
  total_check_ins int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Streaks viewable by everyone"
  ON public.user_streaks FOR SELECT USING (true);
CREATE POLICY "Users manage own streak insert"
  ON public.user_streaks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own streak update"
  ON public.user_streaks FOR UPDATE USING (auth.uid() = user_id);

-- Streak helper RPC: call once per day on app open
CREATE OR REPLACE FUNCTION public.checkin_streak()
RETURNS public.user_streaks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_row user_streaks%ROWTYPE;
  v_today date := (now() at time zone 'utc')::date;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_row FROM user_streaks WHERE user_id = v_user;

  IF NOT FOUND THEN
    INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_check_in, total_check_ins)
    VALUES (v_user, 1, 1, v_today, 1)
    RETURNING * INTO v_row;
    RETURN v_row;
  END IF;

  IF v_row.last_check_in = v_today THEN
    RETURN v_row;
  ELSIF v_row.last_check_in = v_today - 1 THEN
    UPDATE user_streaks
    SET current_streak = current_streak + 1,
        longest_streak = GREATEST(longest_streak, current_streak + 1),
        last_check_in = v_today,
        total_check_ins = total_check_ins + 1,
        updated_at = now()
    WHERE user_id = v_user
    RETURNING * INTO v_row;
  ELSE
    UPDATE user_streaks
    SET current_streak = 1,
        last_check_in = v_today,
        total_check_ins = total_check_ins + 1,
        updated_at = now()
    WHERE user_id = v_user
    RETURNING * INTO v_row;
  END IF;

  RETURN v_row;
END;
$$;

-- Enable realtime for reactions and votes
ALTER PUBLICATION supabase_realtime ADD TABLE public.post_reactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.post_poll_votes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.stories;
