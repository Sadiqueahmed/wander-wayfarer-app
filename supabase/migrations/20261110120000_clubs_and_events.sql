-- P6.2: clubs (communities) people can start and join, and club events with RSVPs.
--
-- Fixes first. Until now anyone signed in could add themselves to any club as
-- role 'admin', which made them a moderator (edit the club, delete its posts)
-- and skipped private-club approval. anon also held write grants on all four
-- tables. Live: 0 clubs, 0 members, 0 events, 0 RSVPs, so nothing to migrate.
--
-- Rules after this migration:
-- * Starting a club makes you its admin (a trigger adds the row). At most 3
--   new clubs per person per day.
-- * Joining: a public club lets you straight in; a private club makes it a
--   request ('pending') that a club admin approves. Nobody picks their own role.
-- * Club admins approve requests, promote members and remove them. The club's
--   creator can't be demoted or removed, and can't leave (delete the club instead).
-- * member_count = approved members, kept by a trigger, not by the client.
-- * A private club's posts, events and RSVPs are seen only by approved members.
--   Only members post in a club.
-- * Approved members create events (ride, meetup, trek, clean-up, other) in
--   the future. The creator or a club admin edits or deletes one.
-- * RSVP 'going' or 'interested'; 'going' respects max_attendees. No RSVPs
--   once an event is over.

/* ─── links to profiles, so the API can embed names and avatars ─── */

ALTER TABLE public.communities
  ALTER COLUMN creator_id SET DEFAULT auth.uid(),
  ALTER COLUMN member_count SET DEFAULT 0,
  ADD CONSTRAINT communities_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.community_members
  ALTER COLUMN user_id SET DEFAULT auth.uid(),
  ADD CONSTRAINT community_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.community_events
  ALTER COLUMN creator_id SET DEFAULT auth.uid(),
  ADD CONSTRAINT community_events_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.event_rsvps
  ALTER COLUMN user_id SET DEFAULT auth.uid(),
  ADD CONSTRAINT event_rsvps_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;

/* ─── what a row may hold ─── */

UPDATE public.communities SET community_type = 'other' WHERE community_type IS NULL OR community_type = 'general';
ALTER TABLE public.communities
  ALTER COLUMN community_type SET DEFAULT 'other',
  ALTER COLUMN community_type SET NOT NULL,
  ADD CONSTRAINT communities_type_check CHECK (community_type IN ('biker_club','travel_group','trekking','photography','culture','other')),
  ADD CONSTRAINT communities_name_check CHECK (char_length(btrim(name)) BETWEEN 3 AND 80),
  ADD CONSTRAINT communities_description_check CHECK (description IS NULL OR char_length(description) <= 300),
  ADD CONSTRAINT communities_about_check CHECK (about IS NULL OR char_length(about) <= 3000),
  ADD CONSTRAINT communities_rules_check CHECK (rules IS NULL OR char_length(rules) <= 2000),
  ADD CONSTRAINT communities_city_check CHECK (city IS NULL OR char_length(city) <= 80),
  ADD CONSTRAINT communities_year_check CHECK (formation_year IS NULL OR formation_year BETWEEN 1900 AND 2100);
CREATE INDEX IF NOT EXISTS communities_member_count_idx ON public.communities (member_count DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS communities_creator_created_idx ON public.communities (creator_id, created_at DESC);

ALTER TABLE public.community_members
  ADD CONSTRAINT community_members_role_check CHECK (role IN ('member','moderator','admin')),
  ADD CONSTRAINT community_members_status_check CHECK (status IN ('approved','pending'));
CREATE INDEX IF NOT EXISTS community_members_user_idx ON public.community_members (user_id);

ALTER TABLE public.community_events
  ALTER COLUMN community_id SET NOT NULL,
  ALTER COLUMN event_date SET NOT NULL,
  ALTER COLUMN event_type SET DEFAULT 'meetup',
  ADD CONSTRAINT community_events_type_check CHECK (event_type IN ('ride','meetup','trek','cleanup','other')),
  ADD CONSTRAINT community_events_title_check CHECK (char_length(btrim(title)) BETWEEN 3 AND 120),
  ADD CONSTRAINT community_events_description_check CHECK (description IS NULL OR char_length(description) <= 2000),
  ADD CONSTRAINT community_events_location_check CHECK (location IS NULL OR char_length(location) <= 200),
  ADD CONSTRAINT community_events_end_check CHECK (end_date IS NULL OR end_date >= event_date),
  ADD CONSTRAINT community_events_capacity_check CHECK (max_attendees IS NULL OR max_attendees BETWEEN 1 AND 1000);
CREATE INDEX IF NOT EXISTS community_events_club_date_idx ON public.community_events (community_id, event_date);

ALTER TABLE public.event_rsvps
  ADD CONSTRAINT event_rsvps_status_check CHECK (status IN ('going','interested'));
CREATE INDEX IF NOT EXISTS event_rsvps_user_idx ON public.event_rsvps (user_id);

/* ─── helpers (SECURITY DEFINER so policies don't recurse through RLS) ─── */

CREATE OR REPLACE FUNCTION public.is_club_member(_user_id uuid, _community_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM community_members
    WHERE user_id = _user_id AND community_id = _community_id AND status = 'approved'
  )
$$;

CREATE OR REPLACE FUNCTION public.is_club_admin(_user_id uuid, _community_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM community_members
    WHERE user_id = _user_id AND community_id = _community_id AND status = 'approved' AND role = 'admin'
  )
$$;

-- Pending requests no longer count as moderators.
CREATE OR REPLACE FUNCTION public.is_community_moderator(_user_id uuid, _community_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM community_members
    WHERE user_id = _user_id AND community_id = _community_id
      AND status = 'approved' AND role IN ('admin','moderator')
  )
$$;

-- Public club, or the caller is an approved member.
CREATE OR REPLACE FUNCTION public.can_see_club(_community_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM communities c
    WHERE c.id = _community_id
      AND (NOT c.is_private OR public.is_club_member(auth.uid(), c.id))
  )
$$;

CREATE OR REPLACE FUNCTION public.can_see_event(_event_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM community_events e
    WHERE e.id = _event_id AND public.can_see_club(e.community_id)
  )
$$;

-- Visible and not over yet.
CREATE OR REPLACE FUNCTION public.can_rsvp_event(_event_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM community_events e
    WHERE e.id = _event_id
      AND coalesce(e.end_date, e.event_date) > now()
      AND public.can_see_club(e.community_id)
  )
$$;

REVOKE ALL ON FUNCTION public.is_club_member(uuid, uuid), public.is_club_admin(uuid, uuid),
  public.can_see_club(uuid), public.can_see_event(uuid), public.can_rsvp_event(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_club_member(uuid, uuid), public.is_club_admin(uuid, uuid),
  public.can_see_club(uuid), public.can_see_event(uuid), public.can_rsvp_event(uuid) TO anon, authenticated;

/* ─── grants: anon only reads; signed-in users write only the columns they own ─── */

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON
  public.communities, public.community_members, public.community_events, public.event_rsvps FROM anon;
REVOKE INSERT, UPDATE, TRUNCATE, REFERENCES, TRIGGER ON
  public.communities, public.community_members, public.community_events, public.event_rsvps FROM authenticated;

GRANT INSERT (name, description, community_type, city, is_private, about, rules, formation_year, cover_image_url)
  ON public.communities TO authenticated;
GRANT UPDATE (name, description, community_type, city, is_private, about, rules, formation_year, cover_image_url, pinned_post_id)
  ON public.communities TO authenticated;

GRANT INSERT (community_id) ON public.community_members TO authenticated;
GRANT UPDATE (role, status) ON public.community_members TO authenticated;

GRANT INSERT (community_id, title, description, event_date, end_date, location, event_type, max_attendees, cover_image_url)
  ON public.community_events TO authenticated;
GRANT UPDATE (title, description, event_date, end_date, location, event_type, max_attendees, cover_image_url)
  ON public.community_events TO authenticated;

GRANT INSERT (event_id, status) ON public.event_rsvps TO authenticated;
GRANT UPDATE (status) ON public.event_rsvps TO authenticated;

/* ─── communities ─── */

DROP POLICY IF EXISTS "Users can create communities" ON public.communities;
DROP POLICY IF EXISTS "Creators can update their communities" ON public.communities;
DROP POLICY IF EXISTS "Community moderators can update their community" ON public.communities;
DROP POLICY IF EXISTS "Creators can delete their communities" ON public.communities;
DROP POLICY IF EXISTS "Communities are viewable by everyone" ON public.communities;

-- The directory lists private clubs too (name, kind, city); their content stays members-only.
CREATE POLICY "Clubs are listed for everyone" ON public.communities
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Signed-in users start clubs" ON public.communities
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);
CREATE POLICY "Club admins edit their club" ON public.communities
  FOR UPDATE TO authenticated
  USING (public.is_club_admin(auth.uid(), id))
  WITH CHECK (public.is_club_admin(auth.uid(), id));
CREATE POLICY "Creators or site admins delete a club" ON public.communities
  FOR DELETE TO authenticated
  USING (auth.uid() = creator_id OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.clubs_before_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM communities
      WHERE creator_id = NEW.creator_id AND created_at > now() - interval '1 day') >= 3 THEN
    RAISE EXCEPTION 'club_limit' USING ERRCODE = 'P0001',
      HINT = 'You can start up to 3 clubs a day.';
  END IF;
  NEW.name := btrim(NEW.name);
  NEW.member_count := 0;
  RETURN NEW;
END $$;
CREATE TRIGGER clubs_before_insert BEFORE INSERT ON public.communities
  FOR EACH ROW EXECUTE FUNCTION public.clubs_before_insert();

-- The founder becomes the first admin.
CREATE OR REPLACE FUNCTION public.clubs_add_founder()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO community_members (community_id, user_id, role, status)
  VALUES (NEW.id, NEW.creator_id, 'admin', 'approved')
  ON CONFLICT (community_id, user_id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER clubs_add_founder AFTER INSERT ON public.communities
  FOR EACH ROW EXECUTE FUNCTION public.clubs_add_founder();

DROP TRIGGER IF EXISTS update_communities_updated_at ON public.communities;
CREATE TRIGGER update_communities_updated_at BEFORE UPDATE ON public.communities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

/* ─── community_members ─── */

DROP POLICY IF EXISTS "Users can join communities" ON public.community_members;
DROP POLICY IF EXISTS "Users can leave communities" ON public.community_members;
DROP POLICY IF EXISTS "Community creators can manage members" ON public.community_members;
DROP POLICY IF EXISTS "Members are viewable by everyone" ON public.community_members;

-- Who is in a private club is members-only. Join requests are seen by the
-- person who asked and the club's admins.
CREATE POLICY "Members are listed where the club is visible" ON public.community_members
  FOR SELECT TO anon, authenticated
  USING (
    auth.uid() = user_id
    OR (status = 'approved' AND public.can_see_club(community_id))
    OR public.is_club_admin(auth.uid(), community_id)
  );
CREATE POLICY "Users join or ask to join" ON public.community_members
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Club admins manage members" ON public.community_members
  FOR UPDATE TO authenticated
  USING (
    public.is_club_admin(auth.uid(), community_id)
    AND user_id <> (SELECT creator_id FROM communities WHERE id = community_id)
  )
  WITH CHECK (
    public.is_club_admin(auth.uid(), community_id)
    AND user_id <> (SELECT creator_id FROM communities WHERE id = community_id)
  );
CREATE POLICY "Members leave; club admins remove" ON public.community_members
  FOR DELETE TO authenticated
  USING (
    (auth.uid() = user_id OR public.is_club_admin(auth.uid(), community_id))
    AND user_id <> (SELECT creator_id FROM communities WHERE id = community_id)
  );

-- Role and status come from the club, never from the person joining.
CREATE OR REPLACE FUNCTION public.club_members_before_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_creator uuid;
  v_private boolean;
BEGIN
  SELECT creator_id, is_private INTO v_creator, v_private FROM communities WHERE id = NEW.community_id;
  IF NEW.user_id = v_creator THEN
    NEW.role := 'admin';
    NEW.status := 'approved';
  ELSE
    NEW.role := 'member';
    NEW.status := CASE WHEN v_private THEN 'pending' ELSE 'approved' END;
  END IF;
  NEW.joined_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER club_members_before_insert BEFORE INSERT ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.club_members_before_insert();

-- Approving a request starts the member's "joined" date.
CREATE OR REPLACE FUNCTION public.club_members_before_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status = 'pending' AND NEW.status = 'approved' THEN
    NEW.joined_at := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER club_members_before_update BEFORE UPDATE ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.club_members_before_update();

CREATE OR REPLACE FUNCTION public.club_member_count_sync()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_club uuid := coalesce(NEW.community_id, OLD.community_id);
BEGIN
  UPDATE communities
  SET member_count = (SELECT count(*) FROM community_members WHERE community_id = v_club AND status = 'approved')
  WHERE id = v_club;
  RETURN NULL;
END $$;
CREATE TRIGGER club_member_count_sync AFTER INSERT OR DELETE OR UPDATE OF status ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.club_member_count_sync();

/* ─── community_posts in clubs ─── */

DROP POLICY IF EXISTS "Posts are viewable by everyone" ON public.community_posts;
DROP POLICY IF EXISTS "Users can create their own posts" ON public.community_posts;

CREATE POLICY "Posts are visible unless in a private club" ON public.community_posts
  FOR SELECT TO anon, authenticated
  USING (community_id IS NULL OR auth.uid() = user_id OR public.can_see_club(community_id));
CREATE POLICY "Users post; in a club only as a member" ON public.community_posts
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND (community_id IS NULL OR public.is_club_member(auth.uid(), community_id))
  );

/* ─── community_events ─── */

DROP POLICY IF EXISTS "Events viewable by everyone" ON public.community_events;
DROP POLICY IF EXISTS "Members can create events" ON public.community_events;
DROP POLICY IF EXISTS "Creators can update events" ON public.community_events;
DROP POLICY IF EXISTS "Creators can delete events" ON public.community_events;

CREATE POLICY "Events are visible where the club is" ON public.community_events
  FOR SELECT TO anon, authenticated USING (public.can_see_club(community_id));
CREATE POLICY "Members create future events" ON public.community_events
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = creator_id
    AND public.is_club_member(auth.uid(), community_id)
    AND event_date > now()
  );
CREATE POLICY "Creators or club admins edit events" ON public.community_events
  FOR UPDATE TO authenticated
  USING (auth.uid() = creator_id OR public.is_club_admin(auth.uid(), community_id))
  WITH CHECK (auth.uid() = creator_id OR public.is_club_admin(auth.uid(), community_id));
CREATE POLICY "Creators or club admins delete events" ON public.community_events
  FOR DELETE TO authenticated
  USING (auth.uid() = creator_id OR public.is_club_admin(auth.uid(), community_id));

-- Whoever makes the event is going.
CREATE OR REPLACE FUNCTION public.club_event_creator_going()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO event_rsvps (event_id, user_id, status)
  VALUES (NEW.id, NEW.creator_id, 'going')
  ON CONFLICT (event_id, user_id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER club_event_creator_going AFTER INSERT ON public.community_events
  FOR EACH ROW EXECUTE FUNCTION public.club_event_creator_going();

/* ─── event_rsvps ─── */

DROP POLICY IF EXISTS "RSVPs are viewable by everyone" ON public.event_rsvps;
DROP POLICY IF EXISTS "Users create own RSVP" ON public.event_rsvps;
DROP POLICY IF EXISTS "Users update own RSVP" ON public.event_rsvps;
DROP POLICY IF EXISTS "Users delete own RSVP" ON public.event_rsvps;

CREATE POLICY "RSVPs are visible where the event is" ON public.event_rsvps
  FOR SELECT TO anon, authenticated USING (public.can_see_event(event_id));
CREATE POLICY "Users RSVP to open events" ON public.event_rsvps
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.can_rsvp_event(event_id));
CREATE POLICY "Users change their RSVP" ON public.event_rsvps
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.can_rsvp_event(event_id));
CREATE POLICY "Users cancel their RSVP" ON public.event_rsvps
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 'going' respects the event's limit. The event row is locked so two last-seat RSVPs can't both get in.
CREATE OR REPLACE FUNCTION public.event_rsvps_capacity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_max integer;
  v_going integer;
BEGIN
  IF NEW.status <> 'going' OR (TG_OP = 'UPDATE' AND OLD.status = 'going') THEN
    RETURN NEW;
  END IF;
  SELECT max_attendees INTO v_max FROM community_events WHERE id = NEW.event_id FOR UPDATE;
  IF v_max IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT count(*) INTO v_going FROM event_rsvps
  WHERE event_id = NEW.event_id AND status = 'going' AND user_id <> NEW.user_id;
  IF v_going >= v_max THEN
    RAISE EXCEPTION 'event_full' USING ERRCODE = 'P0001', HINT = 'This event is full.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER event_rsvps_capacity BEFORE INSERT OR UPDATE OF status ON public.event_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.event_rsvps_capacity();

-- Keep these trigger functions out of the API.
REVOKE ALL ON FUNCTION public.clubs_before_insert(), public.clubs_add_founder(), public.club_members_before_insert(),
  public.club_members_before_update(), public.club_member_count_sync(), public.club_event_creator_going(),
  public.event_rsvps_capacity() FROM PUBLIC, anon, authenticated;
