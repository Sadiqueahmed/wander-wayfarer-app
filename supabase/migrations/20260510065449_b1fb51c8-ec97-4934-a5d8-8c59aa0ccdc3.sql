
-- 1. Roles infrastructure
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin','moderator','vendor','user');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;
CREATE POLICY "Users can view their own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role);
$$;

-- 2. Rental leads: restrict vendor policies
DROP POLICY IF EXISTS "Vendors can view all leads" ON public.rental_leads;
DROP POLICY IF EXISTS "Vendors can claim leads" ON public.rental_leads;

CREATE POLICY "Vendors can view all leads" ON public.rental_leads
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'vendor'));

CREATE POLICY "Vendors can claim leads" ON public.rental_leads
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'vendor'))
  WITH CHECK (public.has_role(auth.uid(), 'vendor'));

-- 3. SOS requests: require authenticated
DROP POLICY IF EXISTS "Active SOS requests are viewable by everyone" ON public.sos_requests;
CREATE POLICY "Active SOS requests are viewable by authenticated users"
  ON public.sos_requests FOR SELECT TO authenticated
  USING (is_active = true);

-- 4. trip-diary storage: enforce folder ownership
DROP POLICY IF EXISTS "Users can upload diary images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own diary images" ON storage.objects;

CREATE POLICY "Users can upload their own diary images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'trip-diary' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can update their own diary images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'trip-diary' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'trip-diary' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can delete their own diary images"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'trip-diary' AND (storage.foldername(name))[1] = auth.uid()::text);

-- 5. trip invite participant: require approved status
CREATE OR REPLACE FUNCTION public.is_trip_invite_participant(_user_id uuid, _invite_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM trip_invites ti
    JOIN community_posts cp ON cp.id = ti.post_id
    WHERE ti.id = _invite_id AND cp.user_id = _user_id
  ) OR EXISTS (
    SELECT 1 FROM trip_join_requests tjr
    WHERE tjr.trip_invite_id = _invite_id
      AND tjr.requester_id = _user_id
      AND tjr.status IN ('approved','accepted')
  )
$$;

-- 6. search_path on remaining functions
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

CREATE OR REPLACE FUNCTION public.nearby_destinations(_destination_id uuid, _radius_km double precision DEFAULT 50)
RETURNS SETOF public.destinations
LANGUAGE sql STABLE SET search_path = public
AS $$
  SELECT d.*
  FROM destinations d
  WHERE d.id != _destination_id
    AND d.coordinates IS NOT NULL
    AND (SELECT dd.coordinates FROM destinations dd WHERE dd.id = _destination_id) IS NOT NULL
    AND (
      6371 * acos(LEAST(1.0, GREATEST(-1.0,
        cos(radians(d.coordinates[1])) * cos(radians((SELECT dd.coordinates[1] FROM destinations dd WHERE dd.id=_destination_id)))
        * cos(radians((SELECT dd.coordinates[0] FROM destinations dd WHERE dd.id=_destination_id)) - radians(d.coordinates[0]))
        + sin(radians(d.coordinates[1])) * sin(radians((SELECT dd.coordinates[1] FROM destinations dd WHERE dd.id=_destination_id)))
      ))) <= _radius_km
    )
  ORDER BY 6371 * acos(LEAST(1.0, GREATEST(-1.0,
    cos(radians(d.coordinates[1])) * cos(radians((SELECT dd.coordinates[1] FROM destinations dd WHERE dd.id=_destination_id)))
    * cos(radians((SELECT dd.coordinates[0] FROM destinations dd WHERE dd.id=_destination_id)) - radians(d.coordinates[0]))
    + sin(radians(d.coordinates[1])) * sin(radians((SELECT dd.coordinates[1] FROM destinations dd WHERE dd.id=_destination_id)))
  )))
  LIMIT 6;
$$;

-- 7. Revoke EXECUTE on trigger-only SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_guide_likes_count() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_completed_trips() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_verify_traveler() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_award_verified_badge() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_award_first_ride_badge() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_award_brotherhood_badge() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_cost_sharing_comment() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_friend_request() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_new_rental_lead() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_trip_join_request() FROM PUBLIC, anon, authenticated;
