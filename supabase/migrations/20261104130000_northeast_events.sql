-- ============ Phase 6: Northeast Events & Scarcity Data Engine ============
-- One row per festival EDITION (e.g. Hornbill 2026). Lifecycle
-- (upcoming → live_now → concluded) is derived from the dates in IST by the
-- app (src/lib/events/lifecycle.ts) and by public.event_lifecycle() below.
--
-- date_status:
--   confirmed    = dates announced for this edition (cite source_url)
--   fixed_annual = traditional festival on the same calendar dates every year
--   expected     = usual window, this edition's dates not yet announced
-- Never store guessed ticket links; leave ticket_url NULL until official.

CREATE TABLE public.northeast_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  name text NOT NULL,
  edition_year integer NOT NULL CHECK (edition_year BETWEEN 2020 AND 2100),
  start_date date NOT NULL,
  end_date date NOT NULL,
  date_status text NOT NULL CHECK (date_status IN ('confirmed','fixed_annual','expected')),
  source_url text,
  state text NOT NULL CHECK (state IN (
    'Arunachal Pradesh','Assam','Manipur','Meghalaya',
    'Mizoram','Nagaland','Sikkim','Tripura'
  )),
  venue text NOT NULL,
  plan_destination text NOT NULL,
  latitude double precision CHECK (latitude BETWEEN 21 AND 30),
  longitude double precision CHECK (longitude BETWEEN 88 AND 98),
  -- How close a route must pass to count as "on the route":
  -- small for single-venue events, large for region-wide festivals (e.g. Bihu).
  match_radius_km integer NOT NULL DEFAULT 15 CHECK (match_radius_km BETWEEN 1 AND 500),
  community text,
  summary text NOT NULL,
  travel_notes text,
  ticket_url text,
  image_url text,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date),
  CHECK (date_status <> 'confirmed' OR source_url IS NOT NULL)
);

CREATE INDEX northeast_events_dates_idx ON public.northeast_events (start_date, end_date) WHERE is_published;

GRANT SELECT ON public.northeast_events TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.northeast_events TO authenticated;
GRANT ALL ON public.northeast_events TO service_role;

ALTER TABLE public.northeast_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published events are public" ON public.northeast_events
  FOR SELECT USING (is_published);
CREATE POLICY "Admins manage events" ON public.northeast_events
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_northeast_events_updated_at BEFORE UPDATE ON public.northeast_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Lifecycle state machine, evaluated against today's date in India.
CREATE OR REPLACE FUNCTION public.event_lifecycle(start_date date, end_date date)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN (now() AT TIME ZONE 'Asia/Kolkata')::date < start_date THEN 'upcoming'
    WHEN (now() AT TIME ZONE 'Asia/Kolkata')::date > end_date THEN 'concluded'
    ELSE 'live_now'
  END;
$$;

-- Seed: generated from src/data/northeastEvents.ts (keep the two in sync).
-- Dates checked 2026-11-04.
INSERT INTO public.northeast_events (slug, name, edition_year, start_date, end_date, date_status, source_url, state, venue, plan_destination, latitude, longitude, match_radius_km, community, summary, travel_notes, ticket_url, image_url) VALUES
  ('hornbill-festival-2026', 'Hornbill Festival', 2026, '2026-12-01', '2026-12-10', 'confirmed', 'https://en.wikipedia.org/wiki/Hornbill_Festival', 'Nagaland', 'Kisama Heritage Village, near Kohima', 'Kohima, Nagaland', 25.611, 94.112, 15, 'All Naga tribes', 'Nagaland''s ''festival of festivals'': all major Naga tribes, morungs, warrior dances and night music.', 'Kohima stays book out weeks ahead. Foreign nationals need a Protected Area Permit; Indian visitors from outside Nagaland need an ILP.', NULL, NULL),
  ('shillong-cherry-blossom-2026', 'Shillong Cherry Blossom Festival', 2026, '2026-11-20', '2026-11-21', 'confirmed', 'https://www.timeout.com/india/news/meghalayas-shillong-cherry-blossom-festival-2026-unveils-first-artist-lineup-090226', 'Meghalaya', 'Shillong (reported at New Shillong Highland Grounds)', 'Shillong, Meghalaya', 25.5788, 91.8933, 20, NULL, 'Music festival timed with the autumn cherry blossoms around Shillong.', 'Expect heavy traffic on the Guwahati–Shillong highway and fully booked hotels on festival nights.', NULL, NULL),
  ('manipur-sangai-festival-2026', 'Manipur Sangai Festival', 2026, '2026-11-21', '2026-11-30', 'expected', NULL, 'Manipur', 'Imphal (main venue in recent editions: Hapta Kangjeibung)', 'Imphal, Manipur', 24.817, 93.9368, 20, NULL, 'Manipur''s state tourism festival, named after the endangered Sangai deer of Loktak Lake.', 'Held 21–30 November in recent years; 2026 dates not yet announced. Check the current situation in Manipur before travelling.', NULL, NULL),
  ('nyokum-2027', 'Nyokum Yullo', 2027, '2027-02-26', '2027-02-26', 'fixed_annual', NULL, 'Arunachal Pradesh', 'Nyishi areas, with main celebrations around Itanagar', 'Itanagar, Arunachal Pradesh', 27.0844, 93.6053, 120, 'Nyishi', 'The Nyishi festival of land and prosperity, celebrated across Nyishi areas.', 'Celebrated across the region, so expect local closures on the day.', NULL, NULL),
  ('aoling-2027', 'Aoling Festival', 2027, '2027-04-01', '2027-04-06', 'fixed_annual', NULL, 'Nagaland', 'Mon district', 'Mon, Nagaland', 26.75, 95.1, 50, 'Konyak', 'The Konyak spring festival marking the new year, with village feasts and dances.', 'Indian visitors from outside Nagaland need an ILP.', NULL, NULL),
  ('mopin-2027', 'Mopin', 2027, '2027-04-05', '2027-04-05', 'fixed_annual', NULL, 'Arunachal Pradesh', 'Aalo (Along) and Galo areas', 'Aalo, Arunachal Pradesh', 28.17, 94.8, 60, 'Galo', 'The Galo harvest festival of prosperity, known for white rice-flour faces and Popir dance.', 'ILP required for Arunachal Pradesh.', NULL, NULL),
  ('bohag-bihu-2027', 'Rongali (Bohag) Bihu', 2027, '2027-04-14', '2027-04-20', 'expected', NULL, 'Assam', 'Across Assam', 'Guwahati, Assam', 26.1445, 91.7362, 300, 'Assamese', 'Assamese New Year: week-long Bihu dances, husori groups and community feasts.', 'Begins on the solar new year (usually 14 April). Offices and many shops close for the first days, and buses fill up.', NULL, NULL),
  ('moatsu-2027', 'Moatsu Mong', 2027, '2027-05-01', '2027-05-03', 'fixed_annual', NULL, 'Nagaland', 'Mokokchung and Ao villages', 'Mokokchung, Nagaland', 26.33, 94.53, 40, 'Ao', 'The Ao festival after sowing, with songs, dances and feasting.', 'Indian visitors from outside Nagaland need an ILP.', NULL, NULL),
  ('ambubachi-mela-2027', 'Ambubachi Mela', 2027, '2027-06-22', '2027-06-26', 'expected', NULL, 'Assam', 'Kamakhya Temple, Guwahati', 'Kamakhya Temple, Guwahati', 26.1664, 91.7055, 15, NULL, 'One of the largest pilgrim gatherings in the Northeast; the temple closes for three days, then reopens.', 'Very heavy crowds and traffic restrictions around Nilachal Hill and central Guwahati.', NULL, NULL),
  ('dree-2027', 'Dree Festival', 2027, '2027-07-05', '2027-07-05', 'fixed_annual', NULL, 'Arunachal Pradesh', 'Ziro Valley', 'Ziro, Arunachal Pradesh', 27.55, 93.83, 40, 'Apatani', 'The Apatani agricultural festival praying for a good harvest.', 'Monsoon season: expect landslide delays on the roads into Ziro. ILP required.', NULL, NULL),
  ('solung-2027', 'Solung', 2027, '2027-09-01', '2027-09-01', 'fixed_annual', NULL, 'Arunachal Pradesh', 'Adi areas, with main celebrations around Pasighat', 'Pasighat, Arunachal Pradesh', 28.07, 95.33, 100, 'Adi', 'The Adi harvest festival, with Ponung dances in villages across the Siang valley.', 'Festivities run for several days around 1 September. ILP required.', NULL, NULL);
