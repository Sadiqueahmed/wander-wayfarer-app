# Location privacy review

Done 2026-11-23, before real riders' data (TASKLIST pre-beta check). Fixes: migration `20261213120000_location_privacy.sql` and a small change in `src/hooks/useLiveRide.ts`.

## Where riders' locations are stored

| Data | Who can read it | How long it's kept |
|---|---|---|
| `live_positions`: each rider's latest position in a group ride (one row, overwritten, no trail) | Members of that ride only (RLS through `is_live_ride_member`). Signed-out users get nothing. | Deleted when the ride ends or the rider leaves. **Now also:** a cleanup job every 15 min ends rides idle for 12 h and deletes any position left on an ended ride. |
| `live_checkins`: "Reached Bomdila" messages with an optional spot | Members of that ride; family through a Tell Home link (that rider's own check-ins only) | Same as positions. |
| Tell Home (`get_live_watch`, no sign-in) | Anyone holding the 160-bit link. Shows only the rider's first name, the ride's route, their own latest position and check-ins. Never the group. | Until the rider stops the link. Shows "not on a ride" between rides. |
| `live_rides.route` and `stops` | Ride members (a thinned copy of the owner's trip; the trip itself stays private) | Kept with the ride record. Not a live location. |
| `sos_requests`: exact spot of an SOS | Every signed-in user while it's open (by design: nearby riders can respond). Signed-out users get nothing. | Until the sender closes it. **Now also:** closed automatically after 24 h, so a forgotten SOS doesn't keep a rider's spot on the board. |
| `push_subscriptions` / `push_devices` `lat`, `lng` (rough area, for "SOS nearby" pushes) | The user only; edge functions with the service key | Overwritten while the app is used. |

## What was checked and is fine

- No location table is readable by `anon`. Every write goes through SECURITY DEFINER functions with `search_path` set, and each checks `auth.uid()` and membership.
- Leaving a ride deletes your position and check-ins at once. Ending a ride deletes everyone's.
- Convoy rides: only the convoy's organisers and going riders learn that a ride is on (`convoy_live_ride`). Positions are still members-only. Going to a convoy does not let you see positions until you join the ride.
- Realtime uses the same RLS, so positions only reach members.
- Ride alerts and SOS pushes use the service key on the server; they never send positions to non-members.

## What was wrong, and the fix

1. **Old positions could stay for days.** Idle rides were ended only when someone started a new ride (there was no scheduled job). Fixed with a `pg_cron` job (`location-privacy-cleanup`, every 15 min).
2. **Forgotten SOS alerts stayed visible forever** with an exact location. Fixed: closed after 24 h by the same job. The sender can send a new one.
3. **Claiming an SOS could rewrite it.** The "claim" policy allowed a responder to change any column of someone else's SOS: its location, message, or who sent it. Fixed with a trigger: others can change only the responder (once) and close it; nobody can move an SOS to another rider.
4. **A phone could keep sharing after the ride ended** (screen off, realtime missed the end). The server already refused the positions, so nothing was stored, but the GPS and the "sharing location" notification kept running. Fixed: when the server refuses a position because the rider isn't in the ride, the app reloads the ride and stops.

## Known and accepted

- Supabase Realtime doesn't apply RLS to deletes, so a signed-in user listening to `live_positions` can see the ride id and user id of a deleted row (never a location). Low risk; revisit if we move positions to Realtime Broadcast.
- Past ride members can still read an ended ride's title, route and stops. No locations of people.

## How to check after applying

Run these as a signed-out user (the publishable key) against the REST API: `live_positions`, `live_rides` and `live_checkins` must answer 401 or an empty list. In SQL: `select jobname, schedule from cron.job;` shows `location-privacy-cleanup`.
