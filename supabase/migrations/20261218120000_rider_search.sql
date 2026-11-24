-- R1.13: find riders by name from the Community page.
--
-- * `profiles.hide_from_search`: a rider can keep out of name search. Off by
--   default (the closed beta depends on people finding each other). Friends
--   still find a hidden rider; nobody else does.
-- * `search_riders(q)`: name search for signed-in riders. It returns only
--   public profile fields (name, photo, home town, verified), plus what helps
--   pick the right person: how many friends you share, one club you're both
--   in, and where the two of you stand (friends, request sent or received).
--   - Name only: there's no search by email or phone.
--   - At least 2 characters, at most 20 results.
--   - People blocked either way, suspended accounts, the searcher and riders
--     with no name never appear.
--   - 300 searches a day per rider (typing counts each pause), so nobody can
--     page through the whole member list.
-- Messages stay friends-only: being findable doesn't let strangers message you.
--
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS hide_from_search boolean NOT NULL DEFAULT false;

-- Only the rider changes it (the profile update policy already limits rows to
-- your own); column grants decide which fields a client may write.
GRANT UPDATE (hide_from_search) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.search_riders(q text)
RETURNS TABLE (
  user_id uuid,
  full_name text,
  avatar_url text,
  location text,
  is_verified boolean,
  mutual_count integer,
  shared_club text,
  friendship text,
  request_id uuid
)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_me uuid := auth.uid();
  v_q text := btrim(coalesce(q, ''));
  v_like text;
  v_prefix text;
  v_word text;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Sign in to search riders.' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_q) < 2 THEN
    RETURN;
  END IF;
  v_q := left(v_q, 60);
  IF NOT public.consume_api_quota(v_me, 'search_riders', 300) THEN
    RAISE EXCEPTION 'Too many searches today. Try again tomorrow.' USING ERRCODE = 'P0001';
  END IF;

  -- Typed % and _ are letters, not wildcards.
  v_q := replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_');
  v_like := '%' || v_q || '%';
  v_prefix := v_q || '%';
  v_word := '% ' || v_q || '%';

  RETURN QUERY
  WITH my_friends AS (
    SELECT CASE WHEN fr.sender_id = v_me THEN fr.receiver_id ELSE fr.sender_id END AS fid
    FROM friend_requests fr
    WHERE fr.status = 'accepted' AND (fr.sender_id = v_me OR fr.receiver_id = v_me)
  ),
  hits AS (
    SELECT p.user_id, p.full_name, p.avatar_url, p.location, p.is_verified,
           CASE
             WHEN p.full_name ILIKE v_prefix THEN 0
             WHEN p.full_name ILIKE v_word THEN 1
             ELSE 2
           END AS rank
    FROM profiles p
    JOIN auth.users u ON u.id = p.user_id
    WHERE p.full_name ILIKE v_like
      AND btrim(p.full_name) <> ''
      AND p.user_id <> v_me
      AND (u.banned_until IS NULL OR u.banned_until <= now())
      AND NOT public.is_blocked_between(v_me, p.user_id)
      AND (NOT p.hide_from_search OR p.user_id IN (SELECT fid FROM my_friends))
    ORDER BY rank, p.full_name
    LIMIT 200
  ),
  scored AS (
    SELECT h.user_id AS uid, h.full_name AS fname, h.avatar_url AS avatar, h.location AS loc,
           h.is_verified AS verified, h.rank,
           (SELECT count(*)::integer
              FROM friend_requests f2
             WHERE f2.status = 'accepted'
               AND (f2.sender_id = h.user_id OR f2.receiver_id = h.user_id)
               AND (CASE WHEN f2.sender_id = h.user_id THEN f2.receiver_id ELSE f2.sender_id END)
                   IN (SELECT fid FROM my_friends)) AS mutual,
           (SELECT c.name
              FROM community_members a
              JOIN community_members b ON b.community_id = a.community_id
              JOIN communities c ON c.id = a.community_id
             WHERE a.user_id = v_me AND a.status = 'approved'
               AND b.user_id = h.user_id AND b.status = 'approved'
             ORDER BY c.member_count DESC
             LIMIT 1) AS club,
           r.id AS rid, r.status AS rstatus, r.sender_id AS rsender
    FROM hits h
    LEFT JOIN LATERAL (
      SELECT fr.id, fr.status, fr.sender_id
      FROM friend_requests fr
      WHERE (fr.sender_id = v_me AND fr.receiver_id = h.user_id)
         OR (fr.sender_id = h.user_id AND fr.receiver_id = v_me)
      ORDER BY (fr.status = 'accepted') DESC
      LIMIT 1
    ) r ON true
  )
  SELECT s.uid, s.fname, s.avatar, s.loc, s.verified, s.mutual, s.club,
         CASE
           WHEN s.rid IS NULL THEN 'none'
           WHEN s.rstatus = 'accepted' THEN 'friends'
           WHEN s.rsender = v_me THEN 'sent'
           ELSE 'received'
         END,
         s.rid
  FROM scored s
  ORDER BY s.rank,
           (s.rstatus = 'accepted') DESC NULLS LAST,
           s.mutual DESC,
           (s.club IS NOT NULL) DESC,
           s.fname
  LIMIT 20;
END;
$$;

REVOKE ALL ON FUNCTION public.search_riders(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_riders(text) TO authenticated;

COMMIT;
