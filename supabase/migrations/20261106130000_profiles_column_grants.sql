-- Security: users could self-verify / edit counters on their own profile.
-- The RLS policies allow a user to update or insert their own row with ANY
-- column, including is_verified, completed_trips_count, eco_points and
-- hidden_gems_visited. Restrict writes to the user-editable columns.
-- SECURITY DEFINER triggers (auto_verify_traveler, increment_completed_trips)
-- run as the owner and are not affected.

REVOKE INSERT, UPDATE ON public.profiles FROM anon, authenticated;

-- user_id is needed for the avatar/banner upsert (ON CONFLICT (user_id)).
-- RLS (auth.uid() = user_id) still prevents pointing a row at another user.
GRANT INSERT (user_id, full_name, avatar_url, banner_url, bio, location,
              interest_tags, preferences, last_seen_at, updated_at)
  ON public.profiles TO authenticated;

GRANT UPDATE (user_id, full_name, avatar_url, banner_url, bio, location,
              interest_tags, preferences, last_seen_at, updated_at)
  ON public.profiles TO authenticated;

-- The trip counter used to add 1 on every status change to 'completed', so
-- toggling one trip completed -> planned -> completed three times auto-verified
-- the user. Recount completed trips instead.
CREATE OR REPLACE FUNCTION public.increment_completed_trips()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND (NEW.status = 'completed' OR OLD.status = 'completed') THEN
    UPDATE profiles
       SET completed_trips_count = (
         SELECT count(*) FROM trips WHERE user_id = NEW.user_id AND status = 'completed'
       )
     WHERE user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;
