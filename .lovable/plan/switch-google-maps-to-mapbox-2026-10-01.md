# Switch Google Maps to Mapbox

## What changes for you

Every map in the app moves from Google Maps to Mapbox. You provide a Mapbox access token once (a card will ask for it when I start), and everything else is handled here.

## What gets migrated

**Interactive maps** (Mapbox GL JS, using your public `pk.` token):
- Plan Trip map (route line, stop markers, popups)
- Map picker used when you drop a pin for start/end/stops
- Destination pages, Campendium map, Northeast India cultural map, ILP check-gates map
- Ride cards' small route preview image (Mapbox static image)

**Search and geocoding** (server-side, using your secret `sk.` token — never in the browser):
- The Google-Maps-style search boxes with type-ahead suggestions and remembered places
- Filling in the address when you pick a point on the map
- Nearby-places lookup

**Directions and road data** (server-side):
- Route calculation with distance, duration and the drawn path (Mapbox Directions API, traffic-aware)
- Live traffic layer in Road-Watch

## What you need to do

1. In Mapbox, copy your **default public token** (starts with `pk.`) — this is enough for everything.
2. Paste it into the connect card when it appears. If you later want custom rate limits or secret-only APIs, a secret token (`sk.`) can be added too, but the public token covers this migration since the app already does search and routing through its own server functions.

Recommended: in your Mapbox account, restrict the token to your app domains once live.

## Technical notes

- Connect the Mapbox connector (public token; add secret token if supplied). Frontend reads `VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN`.
- Replace `src/config/googleMaps.ts` with a Mapbox loader (`mapbox-gl` package), add `src/lib/mapboxService.ts` mirroring `mapsService.ts` (geocoding v5/v6, search box, directions) with graceful fallbacks.
- Rewrite map components to Mapbox GL: `MapCanvas.tsx`, `MapPickerModal.tsx`, `InteractiveMap.tsx`, `NortheastCulturalMap.tsx`, `IlpCheckGateMap.tsx`; keep all existing props/behaviour (markers, route polyline, fit-to-bounds, pick-on-map).
- Edge functions `compute-routes`, `geocoding`, `places-autocomplete`, `places-nearby`, `road-traffic` switch to Mapbox endpoints via the connector gateway; response shapes kept so the frontend needs no rewrites.
- Google Maps connector gets disconnected at the end (Mapbox's terms don't allow running both in one project).
- Verified end to end: type-ahead search, start→end route with distance/time, pick on map, destination and ILP maps.

## Note on the guide assistant

The RAG help assistant is nearly done — its knowledge base is half-indexed and the chat widget is wired. Once the Mapbox switch is approved and done, I'll finish indexing and test it.
