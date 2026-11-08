-- P5.6: reviews of stays, rentals, guides and experiences.
--
-- Only travellers who actually got in touch can review: a logged enquiry
-- (P5.3) to this listing, once its check-in/pickup date has come, or from the
-- day after they enquired when they gave no dates. One review per person per
-- listing; the listing's host can't review it.
--
-- * stay_confirmed: the host marked one of the reviewer's enquiries "Booked"
--   (P5.5). Shown as "Stay confirmed by host". Kept in sync both ways.
-- * The host may post one public reply per review (and edit or remove it).
-- * stays.rating / review_count are kept from real reviews, like places (P3.2).

/* ─── the table ─── */

CREATE TABLE public.listing_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.stays(id) ON DELETE CASCADE,
  -- profiles, so the API can embed the reviewer's name and avatar
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text CHECK (body IS NULL OR char_length(body) BETWEEN 1 AND 2000),
  stay_confirmed boolean NOT NULL DEFAULT false,
  host_reply text CHECK (host_reply IS NULL OR char_length(host_reply) BETWEEN 1 AND 1000),
  host_replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT listing_reviews_one_per_person UNIQUE (listing_id, user_id),
  CONSTRAINT listing_reviews_reply_dated CHECK ((host_reply IS NULL) = (host_replied_at IS NULL))
);
CREATE INDEX listing_reviews_listing_created_idx ON public.listing_reviews (listing_id, created_at DESC);
CREATE INDEX listing_reviews_user_idx ON public.listing_reviews (user_id);
ALTER TABLE public.listing_reviews ENABLE ROW LEVEL SECURITY;

-- Did the signed-in traveller get in touch, and has the time come to review?
-- Only ever about the caller, so it can't be used to see who contacted whom.
CREATE OR REPLACE FUNCTION public.can_review_listing(p_listing uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.enquiries e
    JOIN public.stays s ON s.id = e.listing_id
    WHERE e.listing_id = p_listing
      AND e.user_id = auth.uid()
      AND s.status = 'verified'
      AND s.owner_id IS DISTINCT FROM auth.uid()
      AND coalesce(e.start_date, (e.created_at AT TIME ZONE 'Asia/Kolkata')::date + 1) <= (now() AT TIME ZONE 'Asia/Kolkata')::date
  );
$$;
REVOKE ALL ON FUNCTION public.can_review_listing(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_review_listing(uuid) TO authenticated;

CREATE POLICY "Listing reviews are public" ON public.listing_reviews
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Travellers who enquired add a review" ON public.listing_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND host_reply IS NULL
    AND host_replied_at IS NULL
    AND public.can_review_listing(listing_id)
  );

CREATE POLICY "Reviewers edit their own review" ON public.listing_reviews
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Reviewers or admins delete a review" ON public.listing_reviews
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

/* ─── who may change what ─── */

-- stay_confirmed comes from the enquiries, never from the reviewer.
CREATE OR REPLACE FUNCTION public.stay_was_booked(p_listing uuid, p_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.enquiries WHERE listing_id = p_listing AND user_id = p_user AND status = 'booked'
  );
$$;
REVOKE ALL ON FUNCTION public.stay_was_booked(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- SECURITY DEFINER so it can look at the reviewer's enquiries (closed to them by RLS).
CREATE OR REPLACE FUNCTION public.set_listing_review_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.stay_confirmed := public.stay_was_booked(NEW.listing_id, NEW.user_id);
    NEW.created_at := now();
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  NEW.id := OLD.id;
  NEW.listing_id := OLD.listing_id;
  NEW.user_id := OLD.user_id;
  NEW.created_at := OLD.created_at;
  IF auth.uid() = OLD.user_id THEN
    -- The reviewer edits their words and stars; the reply and the label stay.
    NEW.stay_confirmed := OLD.stay_confirmed;
    NEW.host_reply := OLD.host_reply;
    NEW.host_replied_at := OLD.host_replied_at;
    IF NEW.rating IS DISTINCT FROM OLD.rating OR NEW.body IS DISTINCT FROM OLD.body THEN
      NEW.updated_at := now();
    ELSE
      NEW.updated_at := OLD.updated_at;
    END IF;
  ELSIF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    -- Anyone else (the host's reply function): never the reviewer's words.
    NEW.rating := OLD.rating;
    NEW.body := OLD.body;
    NEW.updated_at := OLD.updated_at;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_listing_review_fields() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER listing_reviews_fields
  BEFORE INSERT OR UPDATE ON public.listing_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_listing_review_fields();

/* ─── ratings on the listing ─── */

ALTER TABLE public.stays
  ADD COLUMN rating numeric(2,1) CHECK (rating BETWEEN 1 AND 5),
  ADD COLUMN review_count integer NOT NULL DEFAULT 0 CHECK (review_count >= 0);

CREATE OR REPLACE FUNCTION public.refresh_listing_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  lid uuid := coalesce(NEW.listing_id, OLD.listing_id);
BEGIN
  -- Lets this one update through the host guard below, then closes again.
  PERFORM set_config('tw.rating_refresh', 'on', true);
  UPDATE public.stays st
  SET rating = s.avg_rating, review_count = s.n
  FROM (
    SELECT round(avg(rating)::numeric, 1) AS avg_rating, count(*)::integer AS n
    FROM public.listing_reviews WHERE listing_id = lid
  ) s
  WHERE st.id = lid;
  PERFORM set_config('tw.rating_refresh', 'off', true);
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.refresh_listing_rating() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER listing_reviews_refresh_rating
  AFTER INSERT OR UPDATE OF rating OR DELETE ON public.listing_reviews
  FOR EACH ROW EXECUTE FUNCTION public.refresh_listing_rating();

-- The host guard (P5.4, P5.5) now also keeps hosts away from the rating.
CREATE OR REPLACE FUNCTION public.guard_stay_host_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  p text;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
     OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by
     OR NEW.listing_type IS DISTINCT FROM OLD.listing_type
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.host_verified_at IS DISTINCT FROM OLD.host_verified_at
     OR NEW.host_checks IS DISTINCT FROM OLD.host_checks THEN
    RAISE EXCEPTION 'Hosts cannot change the status, owner, type or verification of a listing.' USING ERRCODE = '42501';
  END IF;

  IF (NEW.rating IS DISTINCT FROM OLD.rating OR NEW.review_count IS DISTINCT FROM OLD.review_count)
     AND current_setting('tw.rating_refresh', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Ratings come from reviews.' USING ERRCODE = '42501';
  END IF;

  -- A live listing's contact numbers change only after an admin check.
  IF OLD.status = 'verified'
     AND (NEW.host_phone IS DISTINCT FROM OLD.host_phone OR NEW.host_whatsapp IS DISTINCT FROM OLD.host_whatsapp) THEN
    RAISE EXCEPTION 'Contact numbers on a live listing change after review. Use pending_host_phone / pending_host_whatsapp.' USING ERRCODE = '42501';
  END IF;

  -- Photos come from this listing's own folder in our bucket.
  FOREACH p IN ARRAY NEW.photos LOOP
    IF p !~ ('^' || NEW.id::text || '/[0-9a-f-]{36}\.(jpg|webp)$') THEN
      RAISE EXCEPTION 'Photo % is not in this listing''s folder.', p USING ERRCODE = '42501';
    END IF;
  END LOOP;
  IF NEW.image_url IS DISTINCT FROM OLD.image_url
     AND NEW.image_url IS NOT NULL
     AND NEW.image_url NOT LIKE ('%/storage/v1/object/public/listing-photos/' || NEW.id::text || '/%') THEN
    RAISE EXCEPTION 'The cover photo must be one of the listing''s photos.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- New submissions start with no rating.
DROP POLICY IF EXISTS "Users submit pending stays" ON public.stays;
CREATE POLICY "Users submit pending stays" ON public.stays
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = submitted_by
    AND status = 'pending'
    AND (owner_id IS NULL OR owner_id = auth.uid())
    AND photos = '{}'
    AND pending_host_phone IS NULL
    AND pending_host_whatsapp IS NULL
    AND host_verified_at IS NULL
    AND host_checks = '{}'
    AND rating IS NULL
    AND review_count = 0
  );

/* ─── the host's reply ─── */

CREATE OR REPLACE FUNCTION public.reply_to_listing_review(p_review uuid, p_reply text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.listing_reviews;
  listing public.stays;
  reply text := nullif(btrim(coalesce(p_reply, '')), '');
BEGIN
  SELECT * INTO r FROM public.listing_reviews WHERE id = p_review FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That review no longer exists.';
  END IF;
  SELECT * INTO listing FROM public.stays WHERE id = r.listing_id;
  IF listing.owner_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Only the listing''s host can reply.' USING ERRCODE = '42501';
  END IF;
  IF char_length(reply) > 1000 THEN
    RAISE EXCEPTION 'Keep the reply under 1,000 characters.';
  END IF;

  UPDATE public.listing_reviews
  SET host_reply = reply, host_replied_at = CASE WHEN reply IS NULL THEN NULL ELSE now() END
  WHERE id = r.id;

  -- Tell the traveller the first time the host answers.
  IF reply IS NOT NULL AND r.host_reply IS NULL THEN
    INSERT INTO public.notifications (user_id, type, title, body)
    VALUES (r.user_id, 'review', listing.name || ' replied to your review', left(reply, 140));
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.reply_to_listing_review(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reply_to_listing_review(uuid, text) TO authenticated;

/* ─── notifications and the booked label ─── */

CREATE OR REPLACE FUNCTION public.notify_host_of_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  listing public.stays;
BEGIN
  SELECT * INTO listing FROM public.stays WHERE id = NEW.listing_id;
  IF listing.owner_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, title, body)
    VALUES (
      listing.owner_id, 'review',
      'New ' || NEW.rating || '★ review for ' || listing.name,
      coalesce(left(NEW.body, 140), 'No written review.') || ' You can reply from your host dashboard.'
    );
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_host_of_review() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER listing_reviews_notify_host
  AFTER INSERT ON public.listing_reviews
  FOR EACH ROW EXECUTE FUNCTION public.notify_host_of_review();

-- When the host marks an enquiry booked (or un-marks it), the review's label follows.
CREATE OR REPLACE FUNCTION public.sync_review_stay_confirmed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.listing_id IS NOT NULL AND NEW.user_id IS NOT NULL THEN
    UPDATE public.listing_reviews
    SET stay_confirmed = public.stay_was_booked(NEW.listing_id, NEW.user_id)
    WHERE listing_id = NEW.listing_id AND user_id = NEW.user_id;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_review_stay_confirmed() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER enquiries_sync_review_label
  AFTER UPDATE OF status ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.sync_review_stay_confirmed();
