-- Rename TripWeave → Ridgeloom (2026-11-12): the brand name in text users see.
-- Function bodies are copied unchanged from their latest migrations
-- (resolve_report: 20261114120000_stories, guard_community_place:
-- 20261107200000_community_places); only the name changes.
-- Apply on its own with `db query` (see the migration-history note), never `db push`.

BEGIN;

UPDATE public.profiles
SET full_name = 'Ridgeloom Team', bio = 'Official Ridgeloom editorial team.'
WHERE user_id = 'de22f457-ff70-4a57-b3e6-238a0578fe80' AND full_name = 'TripWeave Team';

CREATE OR REPLACE FUNCTION public.resolve_report(p_report uuid, p_action text, p_note text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r content_reports%ROWTYPE;
  v_closed integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can do this.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO r FROM content_reports WHERE id = p_report;
  IF NOT FOUND THEN RAISE EXCEPTION 'Report not found.' USING ERRCODE = 'P0002'; END IF;
  IF r.status <> 'open' THEN RAISE EXCEPTION 'This report was already handled.' USING ERRCODE = 'P0001'; END IF;

  IF p_action = 'remove' THEN
    CASE r.target_type
      WHEN 'post' THEN DELETE FROM community_posts WHERE id = r.target_id;
      WHEN 'comment' THEN DELETE FROM post_comments WHERE id = r.target_id;
      WHEN 'club' THEN DELETE FROM communities WHERE id = r.target_id;
      WHEN 'event' THEN DELETE FROM community_events WHERE id = r.target_id;
      WHEN 'review' THEN DELETE FROM listing_reviews WHERE id = r.target_id;
      WHEN 'place' THEN DELETE FROM destinations WHERE id = r.target_id;
      WHEN 'message' THEN DELETE FROM direct_messages WHERE id = r.target_id;
      WHEN 'story' THEN DELETE FROM guides WHERE id = r.target_id;
      WHEN 'user' THEN RAISE EXCEPTION 'A person can''t be removed. Suspend the account instead.' USING ERRCODE = 'P0001';
    END CASE;
  ELSIF p_action <> 'dismiss' THEN
    RAISE EXCEPTION 'Unknown action.' USING ERRCODE = '22023';
  END IF;

  WITH closed AS (
    UPDATE content_reports SET
      status = CASE WHEN p_action = 'remove' THEN 'actioned' ELSE 'dismissed' END,
      action = CASE WHEN p_action = 'remove' THEN 'removed' ELSE 'dismissed' END,
      resolution_note = left(NULLIF(btrim(p_note), ''), 500),
      resolved_by = auth.uid(),
      resolved_at = now()
    WHERE target_type = r.target_type AND target_id = r.target_id AND status = 'open'
    RETURNING reporter_id
  ), told AS (
    INSERT INTO notifications (user_id, type, title, body)
    SELECT reporter_id, 'report-actioned', 'We took down something you reported',
      'Thanks for helping keep Ridgeloom safe.'
    FROM closed WHERE p_action = 'remove'
    RETURNING 1
  )
  SELECT count(*) INTO v_closed FROM closed;
  RETURN v_closed;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_community_place()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  lng double precision;
  lat double precision;
  dup text;
BEGIN
  IF uid IS NULL OR public.has_role(uid, 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Riders only set the basics; everything else starts empty.
  NEW.added_by := uid;
  NEW.verification := 'community';
  NEW.confirmations := 0;
  NEW.verified_at := NULL;
  NEW.rating := NULL;
  NEW.review_count := 0;
  NEW.is_featured := false;
  NEW.discovery_status := 'iconic';
  NEW.entry_fee := NULL;
  NEW.duration := NULL;
  NEW.highlights := NULL;
  NEW.images := NULL;
  NEW.image_credits := '[]'::jsonb;
  NEW.slug := '';
  NEW.name := btrim(regexp_replace(NEW.name, '\s+', ' ', 'g'));
  NEW.description := nullif(btrim(NEW.description), '');

  IF char_length(NEW.name) NOT BETWEEN 2 AND 80 THEN
    RAISE EXCEPTION 'Place name must be 2 to 80 characters' USING ERRCODE = '22023';
  END IF;
  IF NEW.description IS NULL OR char_length(NEW.description) NOT BETWEEN 20 AND 600 THEN
    RAISE EXCEPTION 'Description must be 20 to 600 characters' USING ERRCODE = '22023';
  END IF;
  -- 10+ digits, allowing spaces or dashes between them, reads as a phone number.
  IF (NEW.name || ' ' || NEW.description || ' ' || coalesce(NEW.location, '')) ~ '(\d[\s-]?){10,}' THEN
    RAISE EXCEPTION 'Please leave out phone numbers' USING ERRCODE = '22023', HINT = 'phone';
  END IF;
  IF NEW.state IS NULL OR NEW.state NOT IN
     ('Assam', 'Meghalaya', 'Arunachal Pradesh', 'Nagaland', 'Manipur', 'Mizoram', 'Tripura', 'Sikkim') THEN
    RAISE EXCEPTION 'Pick one of the eight Northeast states' USING ERRCODE = '22023';
  END IF;
  IF NEW.coordinates IS NULL THEN
    RAISE EXCEPTION 'Drop a pin where the place is' USING ERRCODE = '22023';
  END IF;
  lng := NEW.coordinates[0];
  lat := NEW.coordinates[1];
  IF lng NOT BETWEEN 88.0 AND 97.5 OR lat NOT BETWEEN 21.9 AND 29.5 THEN
    RAISE EXCEPTION 'The pin is outside Northeast India' USING ERRCODE = '22023';
  END IF;

  -- Spam brake: 5 new places per rider per day.
  IF (SELECT count(*) FROM public.destinations
      WHERE added_by = uid AND created_at > now() - interval '1 day') >= 5 THEN
    RAISE EXCEPTION 'You can add 5 places a day. Thanks for all of them!' USING ERRCODE = '54000';
  END IF;

  -- Same name within ~2 km is almost certainly the same place.
  SELECT d.slug INTO dup
  FROM public.destinations d
  WHERE public.slugify(d.name) = public.slugify(NEW.name)
    AND d.coordinates IS NOT NULL
    AND (d.coordinates <-> NEW.coordinates) < 0.02
  LIMIT 1;
  IF dup IS NOT NULL THEN
    RAISE EXCEPTION 'This place is already on Ridgeloom' USING ERRCODE = '23505', HINT = dup;
  END IF;

  RETURN NEW;
END;
$$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261121120000', 'rename_ridgeloom')
ON CONFLICT (version) DO NOTHING;

COMMIT;
