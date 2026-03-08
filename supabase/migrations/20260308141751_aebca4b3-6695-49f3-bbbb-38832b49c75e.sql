
-- Communities table
CREATE TABLE public.communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'general',
  cover_image_url text,
  creator_id uuid NOT NULL,
  is_private boolean NOT NULL DEFAULT false,
  member_count integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Communities are viewable by everyone" ON public.communities FOR SELECT USING (true);
CREATE POLICY "Users can create communities" ON public.communities FOR INSERT WITH CHECK (auth.uid() = creator_id);
CREATE POLICY "Creators can update their communities" ON public.communities FOR UPDATE USING (auth.uid() = creator_id);
CREATE POLICY "Creators can delete their communities" ON public.communities FOR DELETE USING (auth.uid() = creator_id);

-- Community members table
CREATE TABLE public.community_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'member',
  status text NOT NULL DEFAULT 'approved',
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(community_id, user_id)
);

ALTER TABLE public.community_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members are viewable by everyone" ON public.community_members FOR SELECT USING (true);
CREATE POLICY "Users can join communities" ON public.community_members FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can leave communities" ON public.community_members FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Community creators can manage members" ON public.community_members FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.communities WHERE id = community_members.community_id AND creator_id = auth.uid())
);

-- Post views / reach tracking
CREATE TABLE public.post_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id uuid,
  viewed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.post_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Views are insertable by anyone" ON public.post_views FOR INSERT WITH CHECK (true);
CREATE POLICY "Views are viewable by everyone" ON public.post_views FOR SELECT USING (true);

-- Trip invite posts
CREATE TABLE public.trip_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL,
  route_summary text,
  member_limit integer NOT NULL DEFAULT 4,
  start_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Trip invites are viewable by everyone" ON public.trip_invites FOR SELECT USING (true);
CREATE POLICY "Users can create trip invites" ON public.trip_invites FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.community_posts WHERE id = trip_invites.post_id AND user_id = auth.uid())
);

-- Trip join requests
CREATE TABLE public.trip_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_invite_id uuid NOT NULL REFERENCES public.trip_invites(id) ON DELETE CASCADE,
  requester_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(trip_invite_id, requester_id)
);

ALTER TABLE public.trip_join_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Requesters can create join requests" ON public.trip_join_requests FOR INSERT WITH CHECK (auth.uid() = requester_id);
CREATE POLICY "Involved users can view requests" ON public.trip_join_requests FOR SELECT USING (
  auth.uid() = requester_id OR EXISTS (
    SELECT 1 FROM public.trip_invites ti
    JOIN public.community_posts cp ON cp.id = ti.post_id
    WHERE ti.id = trip_join_requests.trip_invite_id AND cp.user_id = auth.uid()
  )
);
CREATE POLICY "Post owners can update requests" ON public.trip_join_requests FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.trip_invites ti
    JOIN public.community_posts cp ON cp.id = ti.post_id
    WHERE ti.id = trip_join_requests.trip_invite_id AND cp.user_id = auth.uid()
  )
);

-- Add community_id to community_posts (optional group posting)
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS community_id uuid REFERENCES public.communities(id) ON DELETE SET NULL;
-- Add post type column  
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS post_type text NOT NULL DEFAULT 'standard';
-- Add share count for reach
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS share_count integer NOT NULL DEFAULT 0;

-- Add verified_traveler to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS completed_trips_count integer NOT NULL DEFAULT 0;
