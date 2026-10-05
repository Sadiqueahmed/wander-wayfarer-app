-- ============ 1. CHALLENGES ============
CREATE TABLE public.challenges (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text,
  icon text NOT NULL DEFAULT 'target',
  goal_type text NOT NULL DEFAULT 'posts',
  goal_target integer NOT NULL DEFAULT 1,
  reward text,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.challenges TO anon;
GRANT SELECT ON public.challenges TO authenticated;
GRANT ALL ON public.challenges TO service_role;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Challenges are viewable by everyone" ON public.challenges FOR SELECT USING (true);
CREATE POLICY "Admins manage challenges" ON public.challenges FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE TRIGGER update_challenges_updated_at BEFORE UPDATE ON public.challenges
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.challenge_participants (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  progress integer NOT NULL DEFAULT 0,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (challenge_id, user_id)
);
GRANT SELECT ON public.challenge_participants TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.challenge_participants TO authenticated;
GRANT ALL ON public.challenge_participants TO service_role;
ALTER TABLE public.challenge_participants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participation is viewable by everyone" ON public.challenge_participants FOR SELECT USING (true);
CREATE POLICY "Users join challenges" ON public.challenge_participants FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own participation" ON public.challenge_participants FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users leave challenges" ON public.challenge_participants FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE TRIGGER update_challenge_participants_updated_at BEFORE UPDATE ON public.challenge_participants
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.challenges (slug, title, description, icon, goal_type, goal_target, reward, ends_at) VALUES
  ('northeast-explorer', 'Northeast Explorer', 'Share a post from each of the 8 Northeast states', 'mountain', 'posts', 8, 'Explorer badge + ₹5,000 voucher', now() + interval '30 days'),
  ('monsoon-warrior', 'Monsoon Warrior', 'Post 3 rain-ready ride reports this month', 'cloud-rain', 'posts', 3, 'Rain-Ready badge', now() + interval '30 days'),
  ('lens-of-the-week', 'Lens of the Week', 'Upload 5 photos from your travels this week', 'camera', 'photos', 5, 'Featured in Photos tab', now() + interval '7 days'),
  ('local-guide', 'Local Guide', 'Comment helpful tips on 10 posts', 'message-circle', 'comments', 10, 'Local Guide badge', now() + interval '14 days');

-- ============ 2. EVENTS + RSVP ============
ALTER TABLE public.community_events
  ALTER COLUMN community_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS cover_image_url text,
  ADD COLUMN IF NOT EXISTS event_type text NOT NULL DEFAULT 'meetup',
  ADD COLUMN IF NOT EXISTS end_date timestamptz,
  ADD COLUMN IF NOT EXISTS max_attendees integer,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TRIGGER update_community_events_updated_at BEFORE UPDATE ON public.community_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.event_rsvps (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id uuid NOT NULL REFERENCES public.community_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'going',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);
GRANT SELECT ON public.event_rsvps TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_rsvps TO authenticated;
GRANT ALL ON public.event_rsvps TO service_role;
ALTER TABLE public.event_rsvps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "RSVPs are viewable by everyone" ON public.event_rsvps FOR SELECT USING (true);
CREATE POLICY "Users create own RSVP" ON public.event_rsvps FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own RSVP" ON public.event_rsvps FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own RSVP" ON public.event_rsvps FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE TRIGGER update_event_rsvps_updated_at BEFORE UPDATE ON public.event_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ 3. GROUPS / TOPIC ROOMS ============
ALTER TABLE public.communities
  ADD COLUMN IF NOT EXISTS about text,
  ADD COLUMN IF NOT EXISTS rules text,
  ADD COLUMN IF NOT EXISTS pinned_post_id uuid;

CREATE OR REPLACE FUNCTION public.is_community_moderator(_user_id uuid, _community_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM community_members
    WHERE user_id = _user_id AND community_id = _community_id
      AND role IN ('admin','moderator')
  )
$$;

CREATE POLICY "Community moderators can update their community" ON public.communities
  FOR UPDATE TO authenticated
  USING (public.is_community_moderator(auth.uid(), id))
  WITH CHECK (public.is_community_moderator(auth.uid(), id));

CREATE POLICY "Community moderators can remove posts in their community" ON public.community_posts
  FOR DELETE TO authenticated
  USING (community_id IS NOT NULL AND public.is_community_moderator(auth.uid(), community_id));

-- ============ 4. ENGAGEMENT UPGRADES ============
CREATE TABLE public.bookmark_collections (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  name text NOT NULL,
  emoji text NOT NULL DEFAULT '📌',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookmark_collections TO authenticated;
GRANT ALL ON public.bookmark_collections TO service_role;
ALTER TABLE public.bookmark_collections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own collections" ON public.bookmark_collections FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER update_bookmark_collections_updated_at BEFORE UPDATE ON public.bookmark_collections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.post_bookmarks
  ADD COLUMN IF NOT EXISTS collection_id uuid REFERENCES public.bookmark_collections(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "Users can update own bookmarks" ON public.post_bookmarks;
CREATE POLICY "Users can update own bookmarks" ON public.post_bookmarks
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT UPDATE ON public.post_bookmarks TO authenticated;

CREATE TABLE public.comment_reactions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  comment_id uuid NOT NULL REFERENCES public.post_comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  reaction_type text NOT NULL DEFAULT 'heart',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (comment_id, user_id)
);
GRANT SELECT ON public.comment_reactions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.comment_reactions TO authenticated;
GRANT ALL ON public.comment_reactions TO service_role;
ALTER TABLE public.comment_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Comment reactions viewable by everyone" ON public.comment_reactions FOR SELECT USING (true);
CREATE POLICY "Users add own comment reaction" ON public.comment_reactions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users change own comment reaction" ON public.comment_reactions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users remove own comment reaction" ON public.comment_reactions FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.get_post_view_counts(_post_ids uuid[])
RETURNS TABLE(post_id uuid, views bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT pv.post_id, count(*)::bigint
  FROM post_views pv
  WHERE pv.post_id = ANY(_post_ids)
  GROUP BY pv.post_id
$$;
GRANT EXECUTE ON FUNCTION public.get_post_view_counts(uuid[]) TO anon, authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.event_rsvps;
ALTER PUBLICATION supabase_realtime ADD TABLE public.challenge_participants;
ALTER PUBLICATION supabase_realtime ADD TABLE public.comment_reactions;