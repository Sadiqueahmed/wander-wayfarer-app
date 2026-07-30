## End-to-End Verification Plan

Goal: confirm the app works with the new Google Maps credentials, focusing on Plan Trip, and surface any remaining breakage.

### Checks to run

1. **Env & config sanity**
   - Confirm `VITE_GOOGLE_MAPS_API_KEY` in `.env` matches what the user pasted.
   - Confirm Supabase edge function secret `GOOGLE_MAPS_API_KEY` is set (via `fetch_secrets`).

2. **Edge function smoke tests** (via `supabase--curl_edge_functions`)
   - `geocoding` — forward geocode ("Tawang") and reverse geocode ("27.58,91.85").
   - `compute-routes` — Guwahati → Shillong.
   - `directions` — same route (legacy fallback).
   - `places-nearby` — POIs around a coordinate.
   - `road-traffic`, `optimize-route` — smoke ping.

3. **Browser E2E via Playwright (headless Chromium on localhost:8080)**
   - `/` homepage: hero + Places autocomplete in the destination search box (type "Shil…", expect suggestions).
   - `/plan`: From/To autocomplete suggestions appear; select two; route renders on map; distance/duration shown; MapPickerModal opens and tiles load.
   - `/ai-planner`: submit small trip, confirm SSE streaming day cards render.
   - `/destinations`, `/destination/:id`: map, nearby POIs.
   - `/northeast`: Campendium split view, Pit Stops.
   - `/community#feed`: feed loads, stories ring, composer opens, presence dot, notification bell.
   - `/profile`: loads for logged-in preview user (auth status check first).
   - Capture console errors and failed network requests on every page; screenshot each.

4. **Report**
   - Table of route → pass/fail + evidence (screenshot path, console/network excerpt).
   - For any failure, name the root cause (missing API enablement, referrer restriction, RLS, code bug) and the smallest fix.

### Out of scope
No code changes in this pass — this is verification only. Fixes will be proposed as a follow-up plan once failures are identified.