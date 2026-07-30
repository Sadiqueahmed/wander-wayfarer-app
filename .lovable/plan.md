## Two places for the new Google Maps credentials

The app uses two separate keys. Both must be replaced.

### 1. Browser key → `.env`
File: `.env` (project root), line 4:

```
VITE_GOOGLE_MAPS_API_KEY="PASTE_BROWSER_KEY_HERE"
```

Used by: map rendering, Places autocomplete on Plan Trip, map picker, destination maps.
Needs: Maps JavaScript API, Places API (New), Geocoding API. Restrict by HTTP referrers (`https://*.lovable.app/*`, `https://*.lovableproject.com/*`, `http://localhost:*`).

### 2. Server key → Supabase secret `GOOGLE_MAPS_API_KEY`
Not a file — it's an Edge Function secret (already exists, needs its value replaced). I'll open the secure form for it so you paste the value directly; nothing gets written into the repo.

Used by edge functions: `geocoding`, `compute-routes`, `directions`, `places-nearby`, `road-traffic`, `optimize-route`.
Needs: Geocoding API, Routes API, Directions API, Places API (legacy + New). No referrer restriction (server-side calls have no referrer) — use "None" or IP-restricted.

### How to hand them over
- Easiest: paste both keys in chat, labelled "browser" and "server". I'll write the browser key into `.env` and store the server key as the secret.
- If you prefer not to paste the server key in chat, say so and I'll open the secure secret form for it instead.
- Same key can be used for both if you set application restrictions to "None", but two keys is safer.

### After the keys are in
I'll re-run the full end-to-end check: edge function smoke tests (geocoding, compute-routes, directions, places-nearby) plus a Playwright pass on `/plan` confirming From/To autocomplete suggestions, route rendering, and distance/duration.
