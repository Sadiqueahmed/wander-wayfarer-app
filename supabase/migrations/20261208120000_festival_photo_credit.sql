-- Festival photos: the attribution for northeast_events.image_url.
-- Same shape as one destinations.image_credits entry
-- ({author, license, licenseUrl, sourceUrl}); CC photos must show it.
-- NULL with a photo is not allowed, so no photo goes up uncredited.
ALTER TABLE public.northeast_events
  ADD COLUMN IF NOT EXISTS image_credit jsonb;

ALTER TABLE public.northeast_events
  DROP CONSTRAINT IF EXISTS northeast_events_image_credited;
ALTER TABLE public.northeast_events
  ADD CONSTRAINT northeast_events_image_credited CHECK (
    image_url IS NULL
    OR (
      jsonb_typeof(image_credit) = 'object'
      AND image_credit ? 'author'
      AND image_credit ? 'license'
      AND image_credit ? 'sourceUrl'
    )
  );
