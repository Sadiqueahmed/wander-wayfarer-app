---
name: Mapping Architecture
description: Mapbox GL for all maps; Mapbox edge functions for geocoding, search, routing, traffic
type: feature
---
All maps use Mapbox GL JS (public token via `VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN`, config in `src/config/mapbox.ts`, style `mapbox://styles/mapbox/outdoors-v12`). Server-side geocoding (`search/geocode/v6/forward`+`reverse`), Search Box autocomplete, Directions (`driving-traffic`), and traffic comparisons run through Supabase Edge Functions via the Mapbox connector gateway (`supabase/functions/_shared/mapboxGateway.ts`). Edge functions translate Mapbox responses into the legacy Google-style shapes the frontend consumes. Google Maps was fully removed (Mapbox terms forbid both providers in one project); only the `translate` function still uses the old Google key.
