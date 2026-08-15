# Restore Google Maps and place search everywhere

## Confirmed diagnosis

- Deployed server-side geocoding, directions, and nearby-place calls are rejected because `GOOGLE_MAPS_API_KEY` has browser referrer restrictions. Edge Functions do not send a browser referrer.
- The deployed Routes v2 call is rejected because Routes API is disabled for Google Cloud project `476410870094`.
- The app mixes Places API (New) autocomplete with legacy Places search/nearby APIs and makes two separate route requests for one trip. This creates inconsistent behavior between the homepage search, Plan Trip, map picker, POIs, and route drawing.

## Repair plan

1. **Replace and validate Google Maps credentials**
   - Link a Google Maps Platform connection with a browser-safe key and a server/gateway connection.
   - Keep the browser key referrer-restricted for the Lovable preview/published domains and localhost.
   - Route server calls through the Google Maps connector gateway so private credentials never reach the browser.
   - Verify Maps JavaScript API, Places API (New), Routes API, Geocoding API, and Static Maps API access before changing UI behavior.

2. **Unify Google-like place search**
   - Keep `AutocompleteSuggestion` and `Place.fetchFields` as the shared Places API (New) implementation.
   - Use the same autocomplete behavior for the homepage From/To search and every Plan Trip start, destination, and stop field.
   - Add debouncing, Northeast/India-aware suggestions without preventing worldwide origins, keyboard navigation, loading/error states, and session-token rotation.
   - Preserve selected place IDs and coordinates in the URL handoff so opening Plan Trip does not need to geocode the same text again.

3. **Standardize map picker and nearby places**
   - Replace legacy `PlacesService.textSearch` and `nearbySearch` paths in the map picker, planner POIs, and interactive maps with Places API (New) gateway calls.
   - Keep click-to-pick and reverse geocoding functional, with clear fallback messages when Google rejects a request.

4. **Consolidate routing on Routes API v2**
   - Use `compute-routes` as the single planner route source for polyline, distance, duration, traffic-aware estimates, and intermediate stops.
   - Remove the duplicate legacy Directions request from the planner flow so one route selection produces one provider call and one consistent result.
   - Preserve existing map markers, route drawing, itinerary state, and saved-trip behavior.

5. **Harden all Maps Edge Functions**
   - Import the standard Supabase CORS headers and include them on success and error responses.
   - Validate request input, check provider HTTP status before parsing, preserve Google status/details, and return actionable 403 messages for key restriction or disabled-API failures.
   - Keep server credentials exclusively in Edge Function environment variables.

6. **End-to-end verification**
   - Test homepage From/To suggestions, selection, and navigation into Plan Trip.
   - Test Plan Trip start/end/intermediate autocomplete, manual typing fallback, map picker, route polyline, distance/duration, POI filters, marker updates, and URL deep links.
   - Smoke-test geocoding, Places, and Routes Edge Functions and check browser console/network output for credential, CORS, and Google API errors.
   - Verify map rendering at desktop and mobile planner sizes.

## Required Google Cloud access

The connected Google Cloud project must have billing active and allow Maps JavaScript API, Places API (New), Routes API, Geocoding API, and Maps Static API. If the supplied server key remains direct rather than gateway-backed, it must not use HTTP-referrer restrictions.
