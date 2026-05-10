
-- 1. SOS requests UPDATE: restrict to owner or assigned responder
DROP POLICY IF EXISTS "Users can update SOS requests" ON public.sos_requests;
CREATE POLICY "Owners and responders can update SOS requests"
  ON public.sos_requests FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR auth.uid() = responder_id)
  WITH CHECK (auth.uid() = user_id OR auth.uid() = responder_id);

-- Allow any authenticated user to claim (set responder_id) on an unclaimed active SOS
CREATE POLICY "Authenticated users can claim unassigned SOS"
  ON public.sos_requests FOR UPDATE TO authenticated
  USING (is_active = true AND responder_id IS NULL)
  WITH CHECK (is_active = true AND auth.uid() = responder_id);

-- 2. SOS chat messages SELECT: only owner or assigned responder
DROP POLICY IF EXISTS "SOS chat viewable by participants" ON public.sos_chat_messages;
CREATE POLICY "SOS chat viewable by owner and responder"
  ON public.sos_chat_messages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sos_requests sr
    WHERE sr.id = sos_chat_messages.sos_id
      AND (sr.user_id = auth.uid() OR sr.responder_id = auth.uid())
  ));

-- Tighten INSERT to require participant
DROP POLICY IF EXISTS "Authenticated users can send SOS chat" ON public.sos_chat_messages;
CREATE POLICY "Participants can send SOS chat"
  ON public.sos_chat_messages FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.sos_requests sr
      WHERE sr.id = sos_chat_messages.sos_id
        AND sr.is_active = true
        AND (sr.user_id = auth.uid() OR sr.responder_id = auth.uid())
    )
  );

-- 3. post_views SELECT: only post owner or the viewer themselves
DROP POLICY IF EXISTS "Views are viewable by everyone" ON public.post_views;
CREATE POLICY "Post owner or viewer can read views"
  ON public.post_views FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.community_posts cp
      WHERE cp.id = post_views.post_id AND cp.user_id = auth.uid()
    )
  );

-- 4. vibe_ratings INSERT: require shared group trip participation
DROP POLICY IF EXISTS "Users can rate trip mates" ON public.vibe_ratings;
DROP POLICY IF EXISTS "Users can insert vibe ratings" ON public.vibe_ratings;
DROP POLICY IF EXISTS "Authenticated users can submit vibe ratings" ON public.vibe_ratings;
CREATE POLICY "Trip mates can submit vibe ratings"
  ON public.vibe_ratings FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = rater_id
    AND rater_id <> rated_user_id
    AND EXISTS (
      SELECT 1
      FROM public.group_trip_participants gtp1
      JOIN public.group_trip_participants gtp2 ON gtp1.trip_id = gtp2.trip_id
      WHERE gtp1.user_id = auth.uid()
        AND gtp2.user_id = rated_user_id
    )
  );

-- 5. Revoke EXECUTE on internal trigger / definer functions from public roles
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_completed_trips() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_verify_traveler() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_award_verified_badge() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_award_first_ride_badge() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_award_brotherhood_badge() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_friend_request() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_cost_sharing_comment() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_trip_join_request() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_new_rental_lead() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_guide_likes_count() FROM PUBLIC, anon, authenticated;
