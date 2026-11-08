-- P5.4: hosts own and edit their listings, and see views and enquiries.
--
-- * owner_id is the host. submitted_by stays as "who suggested it" (often a
--   traveller), so the two are separate.
-- * A host gets a listing by adding it as its host (admin reviews it as
--   usual) or by claiming one already listed (admin calls the listing's
--   number, then approves).
-- * Host edits go live at once, except a new phone or WhatsApp number on a
--   verified listing: that waits in pending_host_* for an admin.
-- * Photos live in the public listing-photos bucket under <listing id>/.

ALTER TABLE public.stays
  ADD COLUMN owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN photos text[] NOT NULL DEFAULT '{}' CHECK (cardinality(photos) <= 8),
  ADD COLUMN season_note text CHECK (char_length(season_note) <= 200),
  ADD COLUMN pending_host_phone text CHECK (char_length(pending_host_phone) <= 20),
  ADD COLUMN pending_host_whatsapp text CHECK (char_length(pending_host_whatsapp) <= 20);

CREATE INDEX stays_owner_idx ON public.stays (owner_id) WHERE owner_id IS NOT NULL;

-- What a host (not an admin) may change. RLS already limits them to their own rows.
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
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Hosts cannot change the status, owner or type of a listing.' USING ERRCODE = '42501';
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

CREATE TRIGGER stays_guard_host_update
  BEFORE UPDATE ON public.stays
  FOR EACH ROW EXECUTE FUNCTION public.guard_stay_host_update();

CREATE POLICY "Hosts see their own listings" ON public.stays
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

CREATE POLICY "Hosts edit their own listings" ON public.stays
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Submitting: anyone signed in; a host may mark themselves as the owner (admin checks it at review).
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
  );

-- Claims on listings that are already on TripWeave.
CREATE TABLE public.listing_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.stays(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  phone text NOT NULL CHECK (phone ~ '^\+?[0-9 ]{7,16}$'),
  relation text NOT NULL CHECK (relation IN ('owner','family','manager','staff')),
  note text CHECK (char_length(note) <= 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE UNIQUE INDEX listing_claims_one_open ON public.listing_claims (listing_id, user_id) WHERE status = 'pending';
CREATE INDEX listing_claims_status_idx ON public.listing_claims (status, created_at DESC);
ALTER TABLE public.listing_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Hosts claim unowned listings" ON public.listing_claims
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
    AND reviewed_at IS NULL
    AND EXISTS (SELECT 1 FROM public.stays s WHERE s.id = listing_id AND s.owner_id IS NULL)
  );
CREATE POLICY "Hosts see their own claims" ON public.listing_claims
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Admins see claims" ON public.listing_claims
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Admin decision on a claim; approving makes the claimant the owner (one owner per listing).
CREATE OR REPLACE FUNCTION public.review_listing_claim(p_claim uuid, p_approve boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.listing_claims;
  listing_name text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins review claims.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO c FROM public.listing_claims WHERE id = p_claim AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That claim is not waiting for review.';
  END IF;
  SELECT name INTO listing_name FROM public.stays WHERE id = c.listing_id;

  IF p_approve THEN
    UPDATE public.stays SET owner_id = c.user_id WHERE id = c.listing_id AND owner_id IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'This listing already has a host.';
    END IF;
    UPDATE public.listing_claims SET status = 'rejected', reviewed_at = now()
      WHERE listing_id = c.listing_id AND status = 'pending' AND id <> c.id;
  END IF;
  UPDATE public.listing_claims SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END, reviewed_at = now()
    WHERE id = c.id;

  INSERT INTO public.notifications (user_id, type, title, body)
  VALUES (
    c.user_id, 'host',
    CASE WHEN p_approve THEN 'You now manage ' || listing_name ELSE 'Your claim for ' || listing_name || ' was not approved' END,
    CASE WHEN p_approve THEN 'Open your host dashboard to update photos, prices and contact details.'
         ELSE 'We could not confirm you run this listing. If that is a mistake, send a new claim with a number we can reach you on.' END
  );
END;
$$;
REVOKE ALL ON FUNCTION public.review_listing_claim(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_listing_claim(uuid, boolean) TO authenticated;

-- Hosts see enquiries to their own listings.
CREATE POLICY "Hosts see enquiries to their listings" ON public.enquiries
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stays s WHERE s.id = listing_id AND s.owner_id = auth.uid()));

-- A new enquiry pings the host.
CREATE OR REPLACE FUNCTION public.notify_host_of_enquiry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  host uuid;
BEGIN
  SELECT owner_id INTO host FROM public.stays WHERE id = NEW.listing_id;
  IF host IS NOT NULL AND host IS DISTINCT FROM NEW.user_id THEN
    INSERT INTO public.notifications (user_id, type, title, body)
    VALUES (
      host, 'enquiry',
      'New enquiry for ' || NEW.listing_name,
      CASE NEW.channel WHEN 'call' THEN 'A traveller tapped Call.' ELSE 'A traveller is messaging you on WhatsApp' END
        || CASE WHEN NEW.start_date IS NOT NULL THEN ' · from ' || to_char(NEW.start_date, 'FMDD Mon') ELSE '' END
        || CASE WHEN NEW.guests IS NOT NULL THEN ' · ' || NEW.guests || CASE WHEN NEW.guests = 1 THEN ' person' ELSE ' people' END ELSE '' END
        || ' · ref ' || NEW.reference
    );
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER enquiries_notify_host
  AFTER INSERT ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.notify_host_of_enquiry();

-- Page views per listing per day. Counted by an RPC so nobody writes the table directly.
CREATE TABLE public.listing_views (
  listing_id uuid NOT NULL REFERENCES public.stays(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT current_date,
  views integer NOT NULL DEFAULT 0,
  PRIMARY KEY (listing_id, day)
);
ALTER TABLE public.listing_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Hosts see their listings' views" ON public.listing_views
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.stays s WHERE s.id = listing_id AND s.owner_id = auth.uid())
  );

CREATE OR REPLACE FUNCTION public.record_listing_view(p_listing uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.listing_views (listing_id, day, views)
  SELECT s.id, current_date, 1 FROM public.stays s
  WHERE s.id = p_listing AND s.status = 'verified'
    -- the host looking at their own page doesn't count
    AND s.owner_id IS DISTINCT FROM auth.uid()
  ON CONFLICT (listing_id, day) DO UPDATE SET views = public.listing_views.views + 1;
$$;
REVOKE ALL ON FUNCTION public.record_listing_view(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_listing_view(uuid) TO anon, authenticated;

-- Listing photos: public to read; only the listing's host uploads or removes.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('listing-photos', 'listing-photos', true, 5242880, ARRAY['image/jpeg','image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Hosts upload their listing photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'listing-photos'
    AND EXISTS (SELECT 1 FROM public.stays s WHERE s.id::text = (storage.foldername(objects.name))[1] AND s.owner_id = auth.uid())
  );
CREATE POLICY "Hosts remove their listing photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'listing-photos'
    AND EXISTS (SELECT 1 FROM public.stays s WHERE s.id::text = (storage.foldername(objects.name))[1] AND s.owner_id = auth.uid())
  );
