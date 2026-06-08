
-- Set REPLICA IDENTITY FULL so UPDATE/DELETE realtime payloads include the old row
ALTER TABLE public.community_posts REPLICA IDENTITY FULL;
ALTER TABLE public.post_comments REPLICA IDENTITY FULL;
ALTER TABLE public.post_likes REPLICA IDENTITY FULL;
ALTER TABLE public.post_bookmarks REPLICA IDENTITY FULL;
ALTER TABLE public.post_images REPLICA IDENTITY FULL;
ALTER TABLE public.notifications REPLICA IDENTITY FULL;
ALTER TABLE public.friend_requests REPLICA IDENTITY FULL;
ALTER TABLE public.direct_messages REPLICA IDENTITY FULL;
ALTER TABLE public.conversations REPLICA IDENTITY FULL;
ALTER TABLE public.group_trips REPLICA IDENTITY FULL;
ALTER TABLE public.group_trip_participants REPLICA IDENTITY FULL;
ALTER TABLE public.ride_plans REPLICA IDENTITY FULL;
ALTER TABLE public.ride_participants REPLICA IDENTITY FULL;
ALTER TABLE public.rental_leads REPLICA IDENTITY FULL;
ALTER TABLE public.road_reports REPLICA IDENTITY FULL;
ALTER TABLE public.pit_stops REPLICA IDENTITY FULL;
ALTER TABLE public.pit_stop_votes REPLICA IDENTITY FULL;
ALTER TABLE public.community_members REPLICA IDENTITY FULL;
ALTER TABLE public.sos_requests REPLICA IDENTITY FULL;

-- Add tables to supabase_realtime publication (ignore if already added)
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'community_posts','post_comments','post_likes','post_bookmarks','post_images',
    'notifications','friend_requests','direct_messages','conversations',
    'group_trips','group_trip_participants','ride_plans','ride_participants',
    'rental_leads','road_reports','pit_stops','pit_stop_votes',
    'community_members','sos_requests'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END $$;
