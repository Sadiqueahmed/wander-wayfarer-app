
-- Trip invite chat messages for real-time conversation
CREATE TABLE public.trip_invite_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_invite_id uuid NOT NULL REFERENCES public.trip_invites(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_invite_messages ENABLE ROW LEVEL SECURITY;

-- Only participants (organizer or requester) can view messages
CREATE OR REPLACE FUNCTION public.is_trip_invite_participant(_user_id uuid, _invite_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    -- Is the post author (organizer)
    SELECT 1 FROM trip_invites ti
    JOIN community_posts cp ON cp.id = ti.post_id
    WHERE ti.id = _invite_id AND cp.user_id = _user_id
  ) OR EXISTS (
    -- Has a join request for this invite
    SELECT 1 FROM trip_join_requests tjr
    WHERE tjr.trip_invite_id = _invite_id AND tjr.requester_id = _user_id
  )
$$;

CREATE POLICY "Participants can view messages" ON public.trip_invite_messages
  FOR SELECT USING (public.is_trip_invite_participant(auth.uid(), trip_invite_id));

CREATE POLICY "Participants can send messages" ON public.trip_invite_messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id
    AND public.is_trip_invite_participant(auth.uid(), trip_invite_id)
  );

-- Enable realtime for the messages table
ALTER PUBLICATION supabase_realtime ADD TABLE public.trip_invite_messages;
