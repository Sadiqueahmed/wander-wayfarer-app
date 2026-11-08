-- P5.5: the Verified host badge, and hosts tracking their enquiries.
--
-- "Verified" on a listing means the team reviewed the listing. "Verified host"
-- goes further: the team checked who runs it. Every host already passed a
-- phone check (P5.4); for the badge an admin also sees a government photo ID
-- (and, where there is one, the homestay registration, or visits) on a video
-- call. We record which checks were done and when, never the documents.
--
-- * A host asks from their dashboard (host_verification_requests).
-- * An admin approves with the checks done, or rejects, or later revokes
--   with a reason. Each decision notifies the host.
-- * The badge belongs to the listing and its current owner: a new owner
--   starts without it.
-- * Who decided stays in the request log, not on the public listing.
--
-- Enquiries get a status the host sets: new, replied, booked, didn't work out.

/* ─── the badge on the listing ─── */

ALTER TABLE public.stays
  ADD COLUMN host_verified_at timestamptz,
  ADD COLUMN host_checks text[] NOT NULL DEFAULT '{}'
    CHECK (host_checks <@ ARRAY['id','registration','visit']::text[]),
  ADD CONSTRAINT stays_host_verified_consistent
    CHECK ((host_verified_at IS NULL) = (cardinality(host_checks) = 0));

-- A new owner (or none, when the owner's account is deleted) loses the badge.
CREATE OR REPLACE FUNCTION public.clear_host_verification_on_owner_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    NEW.host_verified_at := NULL;
    NEW.host_checks := '{}';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER stays_clear_host_verification
  BEFORE UPDATE OF owner_id ON public.stays
  FOR EACH ROW EXECUTE FUNCTION public.clear_host_verification_on_owner_change();

-- Hosts can't award themselves the badge (same guard as P5.4, plus the badge columns).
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

-- New submissions start without the badge.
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
  );

/* ─── requests and the decision log ─── */

CREATE TABLE public.host_verification_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.stays(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- the host's note, e.g. the best time for a video call
  note text CHECK (char_length(note) <= 300),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','revoked')),
  checks text[] NOT NULL DEFAULT '{}' CHECK (checks <@ ARRAY['id','registration','visit']::text[]),
  -- why it was rejected or revoked; the host sees this
  reason text CHECK (char_length(reason) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX host_verification_one_open ON public.host_verification_requests (listing_id) WHERE status = 'pending';
CREATE INDEX host_verification_status_idx ON public.host_verification_requests (status, created_at);
CREATE INDEX host_verification_listing_idx ON public.host_verification_requests (listing_id, created_at DESC);
ALTER TABLE public.host_verification_requests ENABLE ROW LEVEL SECURITY;

-- The owner of a live listing without the badge may ask.
CREATE POLICY "Hosts ask for verification" ON public.host_verification_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
    AND checks = '{}'
    AND reason IS NULL
    AND reviewed_at IS NULL
    AND reviewed_by IS NULL
    AND EXISTS (
      SELECT 1 FROM public.stays s
      WHERE s.id = listing_id AND s.owner_id = auth.uid() AND s.status = 'verified' AND s.host_verified_at IS NULL
    )
  );
CREATE POLICY "Hosts see their verification requests" ON public.host_verification_requests
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Admins see verification requests" ON public.host_verification_requests
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Admin decision. Approving needs at least the photo ID check.
CREATE OR REPLACE FUNCTION public.review_host_verification(
  p_request uuid, p_approve boolean, p_checks text[] DEFAULT '{}', p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.host_verification_requests;
  listing public.stays;
  v_checks text[] := ARRAY(SELECT DISTINCT unnest(coalesce(p_checks, '{}')) ORDER BY 1);
  why text := nullif(btrim(coalesce(p_reason, '')), '');
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins review verification.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO r FROM public.host_verification_requests WHERE id = p_request AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That request is not waiting for review.';
  END IF;
  SELECT * INTO listing FROM public.stays WHERE id = r.listing_id FOR UPDATE;

  IF p_approve THEN
    IF NOT ('id' = ANY (v_checks)) THEN
      RAISE EXCEPTION 'Check a government photo ID before approving.';
    END IF;
    IF NOT (v_checks <@ ARRAY['id','registration','visit']::text[]) THEN
      RAISE EXCEPTION 'Unknown check.';
    END IF;
    IF listing.owner_id IS DISTINCT FROM r.user_id THEN
      RAISE EXCEPTION 'This person no longer runs the listing.';
    END IF;
    UPDATE public.stays SET host_verified_at = now(), host_checks = v_checks WHERE id = listing.id;
  ELSIF why IS NULL THEN
    RAISE EXCEPTION 'Say why, so the host knows what to fix.';
  END IF;

  UPDATE public.host_verification_requests
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      checks = CASE WHEN p_approve THEN v_checks ELSE '{}' END,
      reason = CASE WHEN p_approve THEN NULL ELSE left(why, 300) END,
      reviewed_at = now(),
      reviewed_by = auth.uid()
  WHERE id = r.id;

  INSERT INTO public.notifications (user_id, type, title, body)
  VALUES (
    r.user_id, 'host',
    CASE WHEN p_approve THEN listing.name || ' now has the Verified host badge'
         ELSE 'Your Verified host request for ' || listing.name || ' was not approved' END,
    CASE WHEN p_approve THEN 'Travellers see the badge on your listing. Keep replying to enquiries to keep their trust.'
         ELSE left(why, 300) || ' You can ask again from your host dashboard.' END
  );
END;
$$;
REVOKE ALL ON FUNCTION public.review_host_verification(uuid, boolean, text[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_host_verification(uuid, boolean, text[], text) TO authenticated;

-- Admin takes the badge away (complaints, a fake ID found later, the place closed).
CREATE OR REPLACE FUNCTION public.revoke_host_verification(p_listing uuid, p_reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  listing public.stays;
  why text := nullif(btrim(coalesce(p_reason, '')), '');
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins revoke verification.' USING ERRCODE = '42501';
  END IF;
  IF why IS NULL THEN
    RAISE EXCEPTION 'Say why the badge is being removed.';
  END IF;
  SELECT * INTO listing FROM public.stays WHERE id = p_listing FOR UPDATE;
  IF NOT FOUND OR listing.host_verified_at IS NULL THEN
    RAISE EXCEPTION 'This listing does not have the badge.';
  END IF;

  UPDATE public.stays SET host_verified_at = NULL, host_checks = '{}' WHERE id = listing.id;
  -- The approval that granted it becomes the record of the revocation.
  UPDATE public.host_verification_requests
  SET status = 'revoked', reason = left(why, 300), reviewed_at = now(), reviewed_by = auth.uid()
  WHERE id = (
    SELECT id FROM public.host_verification_requests
    WHERE listing_id = listing.id AND status = 'approved'
    ORDER BY reviewed_at DESC NULLS LAST LIMIT 1
  );

  IF listing.owner_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, title, body)
    VALUES (
      listing.owner_id, 'host',
      'The Verified host badge was removed from ' || listing.name,
      left(why, 300) || ' If you think this is a mistake, ask again from your host dashboard.'
    );
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.revoke_host_verification(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_host_verification(uuid, text) TO authenticated;

/* ─── enquiry status, set by the host ─── */

ALTER TABLE public.enquiries
  ADD CONSTRAINT enquiries_status_check CHECK (status IN ('pending','replied','booked','closed'));

CREATE OR REPLACE FUNCTION public.set_enquiry_status(p_enquiry uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_status NOT IN ('pending','replied','booked','closed') THEN
    RAISE EXCEPTION 'Unknown status.';
  END IF;
  UPDATE public.enquiries e SET status = p_status
  FROM public.stays s
  WHERE e.id = p_enquiry AND s.id = e.listing_id AND s.owner_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'You can only update enquiries to your own listings.' USING ERRCODE = '42501';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.set_enquiry_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_enquiry_status(uuid, text) TO authenticated;
