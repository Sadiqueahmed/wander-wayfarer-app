-- NERM (North East Riders Meet): a riders' meet, not a festival, but it
-- uses the same row so convoys, "Plan a trip around this" and the calendar
-- work for it. kind = 'riders_meet' gives it the NERM page and, in its
-- season, the banner on Home, Community, Ride and the calendar
-- (src/lib/events/nerm.ts). Each year: insert the next edition's row.
-- Facts from the organisers' site, nerm.online (checked 2026-11-18).

ALTER TABLE public.northeast_events
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'festival';
ALTER TABLE public.northeast_events DROP CONSTRAINT IF EXISTS northeast_events_kind_check;
ALTER TABLE public.northeast_events
  ADD CONSTRAINT northeast_events_kind_check CHECK (kind IN ('festival', 'riders_meet'));

INSERT INTO public.northeast_events (slug, name, edition_year, start_date, end_date, date_status, source_url, state, venue, plan_destination, latitude, longitude, match_radius_km, community, summary, travel_notes, ticket_url, image_url, image_credit, gallery, crafts, kind) VALUES
  ('nerm-2026', 'North East Riders Meet', 2026, '2026-11-20', '2026-11-22', 'confirmed', 'https://www.nerm.online/About', 'Sikkim', 'Lingkhim Tar, Namchi', 'Namchi, Sikkim', 27.1662, 88.3639, 30, NULL,
   'The 16th North East Riders Meet: riders and clubs from all eight states for three days of rideouts, live music and brotherhood, hosted by Open Road Wanderers MC.',
   'Registration for 2026 is closed. Solo riders need a NEAR club''s approval, and the organisers ask for valid riding documents; insurance is your own. Indian riders need no permit for Namchi; foreign nationals need a Restricted Area Permit for Sikkim.',
   'https://nerm.online/', NULL, NULL, '[]'::jsonb, '[]'::jsonb, 'riders_meet')
ON CONFLICT (slug) DO NOTHING;
