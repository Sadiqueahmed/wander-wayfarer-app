-- Site-wide daily ceilings for paid edge functions (M1 prep: spend caps).
--
-- Per-user and per-guest-IP limits already exist (api_usage, api_guest_usage),
-- but they multiply with the number of riders, and guest IPs can be faked. This
-- counts every call to a paid function, from anyone, against one daily total,
-- so the most a busy (or abused) day can cost is known in advance.

CREATE TABLE IF NOT EXISTS public.api_global_usage (
  fn text NOT NULL,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (fn, day)
);
-- Service-only, like api_usage: RLS on with no policies.
ALTER TABLE public.api_global_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_global_usage FROM anon, authenticated;

-- Counts one call and returns the day's new total (the caller compares it with
-- the cap and decides on alerts). Atomic single upsert. Keeps 90 days.
CREATE OR REPLACE FUNCTION public.consume_global_quota(p_fn text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  INSERT INTO public.api_global_usage AS u (fn, day, count)
  VALUES (p_fn, (now() AT TIME ZONE 'utc')::date, 1)
  ON CONFLICT (fn, day) DO UPDATE SET count = u.count + 1
  RETURNING u.count INTO v_count;
  IF v_count = 1 THEN
    DELETE FROM public.api_global_usage WHERE day < (now() AT TIME ZONE 'utc')::date - 90;
  END IF;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_global_quota(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_global_quota(text) TO service_role;

-- Admins can see today's and recent totals (for the admin page); nobody else.
CREATE OR REPLACE FUNCTION public.admin_api_usage(p_days integer DEFAULT 7)
RETURNS TABLE (fn text, day date, count integer)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'admins only' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT g.fn, g.day, g.count
    FROM public.api_global_usage g
    WHERE g.day > (now() AT TIME ZONE 'utc')::date - LEAST(GREATEST(p_days, 1), 90)
    ORDER BY g.day DESC, g.fn;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_api_usage(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_api_usage(integer) TO authenticated;
