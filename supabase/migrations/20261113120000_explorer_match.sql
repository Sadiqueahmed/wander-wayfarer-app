-- P6.4: Explorer Match.
--
-- Opt-in by posting a "travel window": which Northeast states, which dates,
-- how you travel, and a short note. Trips stay private and are never read.
--
-- * Only you can read your windows. Other people see one only through
--   explorer_matches(), and only when they have an upcoming window of their
--   own that overlaps it in dates and states. No window = invisible, and you
--   see nobody.
-- * Matches leave out people blocked either way and suspended accounts.
-- * Ranked by days overlapping, states shared and interests shared
--   (profiles.interest_tags). At most 3 upcoming windows each, up to 60 days
--   long, starting within a year.

/* ─── table ─── */

CREATE TABLE public.travel_windows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  states text[] NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  travel_mode text NOT NULL DEFAULT 'any'
    CHECK (travel_mode IN ('motorbike', 'car', 'public', 'any')),
  note text CHECK (note IS NULL OR char_length(note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT travel_windows_states_check CHECK (
    cardinality(states) BETWEEN 1 AND 3
    AND states <@ ARRAY['Assam', 'Meghalaya', 'Arunachal Pradesh', 'Nagaland', 'Manipur', 'Mizoram', 'Tripura', 'Sikkim']::text[]
  ),
  CONSTRAINT travel_windows_dates_check CHECK (end_date >= start_date AND end_date - start_date <= 60)
);
CREATE INDEX travel_windows_user_idx ON public.travel_windows (user_id, end_date);
CREATE INDEX travel_windows_dates_idx ON public.travel_windows (end_date, start_date);
CREATE INDEX travel_windows_states_idx ON public.travel_windows USING gin (states);

ALTER TABLE public.travel_windows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "People see their own travel windows" ON public.travel_windows
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "People add travel windows" ON public.travel_windows
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "People edit their travel windows" ON public.travel_windows
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "People remove their travel windows" ON public.travel_windows
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

REVOKE ALL ON public.travel_windows FROM anon, authenticated;
GRANT SELECT, DELETE ON public.travel_windows TO authenticated;
GRANT INSERT (states, start_date, end_date, travel_mode, note) ON public.travel_windows TO authenticated;
GRANT UPDATE (states, start_date, end_date, travel_mode, note) ON public.travel_windows TO authenticated;

-- Owner from the session; dates still ahead; 3 upcoming windows, 10 new a day.
CREATE OR REPLACE FUNCTION public.guard_travel_window()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := auth.uid();
    NEW.created_at := now();
    IF NEW.user_id IS NULL THEN
      RAISE EXCEPTION 'Sign in to post a travel window.' USING ERRCODE = '42501';
    END IF;
    IF (SELECT count(*) FROM travel_windows WHERE user_id = NEW.user_id AND created_at > now() - interval '1 day') >= 10 THEN
      RAISE EXCEPTION 'You''ve added a lot of travel windows today. Try again tomorrow.' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    NEW.user_id := OLD.user_id;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.updated_at := now();
  NEW.note := NULLIF(btrim(NEW.note), '');
  NEW.states := ARRAY(SELECT DISTINCT unnest(NEW.states) ORDER BY 1);

  IF NEW.end_date < current_date THEN
    RAISE EXCEPTION 'Those dates have already passed.' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.start_date > current_date + 365 THEN
    RAISE EXCEPTION 'Pick dates within the next year.' USING ERRCODE = 'P0001';
  END IF;
  IF (SELECT count(*) FROM travel_windows
      WHERE user_id = NEW.user_id AND end_date >= current_date AND id <> NEW.id) >= 3 THEN
    RAISE EXCEPTION 'You can have 3 upcoming travel windows. Remove one first.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_guard_travel_window BEFORE INSERT OR UPDATE ON public.travel_windows
  FOR EACH ROW EXECUTE FUNCTION public.guard_travel_window();

/* ─── matches ─── */

-- People whose upcoming window overlaps one of mine in dates and states.
-- One row per person (their best-fitting window), best first, at most 50.
CREATE OR REPLACE FUNCTION public.explorer_matches()
RETURNS TABLE (
  user_id uuid,
  full_name text,
  avatar_url text,
  location text,
  is_verified boolean,
  window_id uuid,
  my_window_id uuid,
  states text[],
  shared_states text[],
  start_date date,
  end_date date,
  travel_mode text,
  note text,
  overlap_start date,
  overlap_end date,
  overlap_days integer,
  shared_interests text[],
  friendship text,
  score integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH me AS (
    SELECT auth.uid() AS id,
      COALESCE((SELECT p.interest_tags FROM profiles p WHERE p.user_id = auth.uid()), '{}'::text[]) AS tags
  ),
  mine AS (
    SELECT w.* FROM travel_windows w, me WHERE w.user_id = me.id AND w.end_date >= current_date
  ),
  pairs AS (
    SELECT
      t.user_id, t.id AS window_id, m.id AS my_window_id, t.states, t.start_date, t.end_date, t.travel_mode, t.note,
      GREATEST(m.start_date, t.start_date) AS overlap_start,
      LEAST(m.end_date, t.end_date) AS overlap_end,
      (LEAST(m.end_date, t.end_date) - GREATEST(m.start_date, t.start_date) + 1) AS overlap_days,
      ARRAY(SELECT unnest(m.states) INTERSECT SELECT unnest(t.states) ORDER BY 1) AS shared_states,
      LEAST(m.end_date - m.start_date, t.end_date - t.start_date) + 1 AS shorter_len,
      LEAST(cardinality(m.states), cardinality(t.states)) AS fewer_states
    FROM mine m
    JOIN travel_windows t
      ON t.user_id <> m.user_id
     AND t.end_date >= current_date
     AND t.start_date <= m.end_date AND t.end_date >= m.start_date
     AND t.states && m.states
  ),
  scored AS (
    SELECT p.*,
      ARRAY(SELECT unnest(COALESCE(pr.interest_tags, '{}'::text[])) INTERSECT SELECT unnest(me.tags) ORDER BY 1) AS shared_interests,
      pr.full_name, pr.avatar_url, pr.location, COALESCE(pr.is_verified, false) AS is_verified,
      cardinality(ARRAY(SELECT unnest(COALESCE(pr.interest_tags, '{}'::text[])) UNION SELECT unnest(me.tags))) AS all_tags
    FROM pairs p
    CROSS JOIN me
    LEFT JOIN profiles pr ON pr.user_id = p.user_id
    WHERE NOT public.is_blocked_between(me.id, p.user_id)
      AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id AND u.banned_until > now())
  ),
  ranked AS (
    SELECT s.*,
      round(
        50.0 * s.overlap_days / GREATEST(s.shorter_len, 1)
        + 30.0 * cardinality(s.shared_states) / GREATEST(s.fewer_states, 1)
        + CASE WHEN s.all_tags > 0 THEN 20.0 * cardinality(s.shared_interests) / s.all_tags ELSE 0 END
      )::integer AS score
    FROM scored s
  ),
  best AS (
    SELECT DISTINCT ON (r.user_id) r.*
    FROM ranked r
    ORDER BY r.user_id, r.score DESC, r.overlap_start
  )
  SELECT
    b.user_id, b.full_name, b.avatar_url, b.location, b.is_verified,
    b.window_id, b.my_window_id, b.states, b.shared_states, b.start_date, b.end_date, b.travel_mode, b.note,
    b.overlap_start, b.overlap_end, b.overlap_days, b.shared_interests,
    (SELECT CASE
        WHEN fr.status = 'accepted' THEN 'friends'
        WHEN fr.sender_id = auth.uid() THEN 'sent'
        ELSE 'received'
      END
     FROM friend_requests fr
     WHERE fr.status IN ('pending', 'accepted')
       AND ((fr.sender_id = auth.uid() AND fr.receiver_id = b.user_id) OR (fr.sender_id = b.user_id AND fr.receiver_id = auth.uid()))
     ORDER BY (fr.status = 'accepted') DESC
     LIMIT 1) AS friendship,
    b.score
  FROM best b
  ORDER BY b.score DESC, b.overlap_start, b.user_id
  LIMIT 50
$$;

REVOKE ALL ON FUNCTION public.guard_travel_window() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.explorer_matches() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.explorer_matches() TO authenticated;
