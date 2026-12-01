-- R1.26 b6: spam guard on what signed-out visitors can write
-- (docs/DB-AUDIT.md #5 and the "Anonymous writes" note).
--
-- Every cap lives here in the database, so a script hitting the API directly
-- meets the same limits as the app. No captcha yet.
--
--   newsletter sign-ups   3 a day per person, 200 a day across the site
--   testimonials          no public writes at all (nothing in the app sends them)
--   story / listing views a person counts once per story or listing per day,
--                         and at most 300 counted views a day
--
-- "A person" is the signed-in rider, or a hash of the caller's IP when signed
-- out. The hashes are deleted after two days. Safe to apply before or after
-- the app change: function signatures don't change.

BEGIN;

/* ─── 1. the counter ─── */

-- One row per (what, who, day). Nobody reads or writes it through the API.
CREATE TABLE IF NOT EXISTS public.rate_hits (
  bucket text NOT NULL,
  who    text NOT NULL,
  day    date NOT NULL DEFAULT current_date,
  hits   integer NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket, who, day)
);
ALTER TABLE public.rate_hits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rate_hits FROM PUBLIC, anon, authenticated;

-- Who is calling: 'u:<user id>' when signed in, else 'ip:<sha256 of the IP>'.
-- Supabase sits behind Cloudflare, so cf-connecting-ip is the real client;
-- the others are fallbacks. No IP at all (e.g. a direct SQL call) shares one
-- 'unknown' key, so it is still capped.
CREATE OR REPLACE FUNCTION public.caller_key()
RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_headers json;
  v_ip text;
BEGIN
  IF v_uid IS NOT NULL THEN
    RETURN 'u:' || v_uid::text;
  END IF;
  BEGIN
    v_headers := nullif(current_setting('request.headers', true), '')::json;
  EXCEPTION WHEN others THEN
    v_headers := NULL;
  END;
  v_ip := btrim(coalesce(
    v_headers ->> 'cf-connecting-ip',
    v_headers ->> 'x-real-ip',
    split_part(v_headers ->> 'x-forwarded-for', ',', 1)
  ));
  IF v_ip IS NULL OR v_ip = '' THEN
    RETURN 'unknown';
  END IF;
  RETURN 'ip:' || encode(sha256(convert_to(v_ip, 'UTF8')), 'hex');
END;
$$;

-- Count one hit for (bucket, who, today) and say whether it's within p_max.
-- p_who defaults to the caller; pass 'all' for a site-wide ceiling.
CREATE OR REPLACE FUNCTION public.take_hit(p_bucket text, p_max integer, p_who text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_hits integer;
BEGIN
  INSERT INTO rate_hits (bucket, who, day, hits)
  VALUES (p_bucket, coalesce(p_who, caller_key()), current_date, 1)
  ON CONFLICT (bucket, who, day) DO UPDATE SET hits = rate_hits.hits + 1
  RETURNING hits INTO v_hits;
  RETURN v_hits <= p_max;
END;
$$;

-- Only the guarded functions below call these, never the API.
REVOKE ALL ON FUNCTION public.caller_key() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.take_hit(text, integer, text) FROM PUBLIC, anon, authenticated;

-- Old rows go once a day; only today's count matters.
CREATE OR REPLACE FUNCTION public.rate_hits_cleanup()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM rate_hits WHERE day < current_date - 1
$$;
REVOKE ALL ON FUNCTION public.rate_hits_cleanup() FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
-- Scheduling under the same name again replaces the job.
SELECT cron.schedule('rate-hits-cleanup', '17 3 * * *', 'SELECT public.rate_hits_cleanup()');

/* ─── 2. newsletter ─── */

-- SECURITY DEFINER so it can call take_hit, which the caller can't.
CREATE OR REPLACE FUNCTION public.guard_newsletter_signup()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.take_hit('newsletter', 3) OR NOT public.take_hit('newsletter', 200, 'all') THEN
    RAISE EXCEPTION 'Too many sign-ups from here today. Try again tomorrow.' USING ERRCODE = 'P0001';
  END IF;
  NEW.email := lower(btrim(NEW.email));
  NEW.is_active := true;
  NEW.subscribed_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_newsletter_signup() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_newsletter_signup ON public.newsletter_subscribers;
CREATE TRIGGER trg_guard_newsletter_signup BEFORE INSERT ON public.newsletter_subscribers
  FOR EACH ROW EXECUTE FUNCTION public.guard_newsletter_signup();

/* ─── 3. testimonials: no public writes ─── */

-- Nothing in the app sends testimonials; the open insert was only a spam door.
-- Approved ones stay readable. The owner can still add them in the dashboard.
DROP POLICY IF EXISTS "Anyone can submit testimonials" ON public.testimonials;
REVOKE INSERT, UPDATE, DELETE ON public.testimonials FROM anon, authenticated;

/* ─── 4. view counters ─── */

-- Each person counts once per story per day, and at most 300 counted views a
-- day in all. Repeat views are quietly ignored; the caller sees no error.
CREATE OR REPLACE FUNCTION public.count_story_view(p_story uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM guides WHERE id = p_story AND is_published) THEN
    RETURN;
  END IF;
  IF NOT take_hit('story_view:' || p_story::text, 1) THEN
    RETURN;
  END IF;
  IF NOT take_hit('views', 300) THEN
    RETURN;
  END IF;
  UPDATE guides SET views_count = coalesce(views_count, 0) + 1 WHERE id = p_story AND is_published;
END;
$$;
REVOKE ALL ON FUNCTION public.count_story_view(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.count_story_view(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_listing_view(p_listing uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Only verified listings count, and the host looking at their own page doesn't.
  IF NOT EXISTS (SELECT 1 FROM stays s WHERE s.id = p_listing AND s.status = 'verified'
                 AND s.owner_id IS DISTINCT FROM auth.uid()) THEN
    RETURN;
  END IF;
  IF NOT take_hit('listing_view:' || p_listing::text, 1) THEN
    RETURN;
  END IF;
  IF NOT take_hit('views', 300) THEN
    RETURN;
  END IF;
  INSERT INTO listing_views (listing_id, day, views)
  VALUES (p_listing, current_date, 1)
  ON CONFLICT (listing_id, day) DO UPDATE SET views = listing_views.views + 1;
END;
$$;
REVOKE ALL ON FUNCTION public.record_listing_view(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_listing_view(uuid) TO anon, authenticated;

COMMIT;
