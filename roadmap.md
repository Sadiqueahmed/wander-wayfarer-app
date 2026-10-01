# Roadmap

## In progress: Mapbox migration (Google Maps → Mapbox GL)
- [x] Connect Mapbox connector (MAPBOX_API_KEY, MAPBOX_PUBLIC_TOKEN, VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN)
- [ ] Install mapbox-gl + types
- [ ] Replace src/config/googleMaps.ts with Mapbox loader (mapbox.ts)
- [ ] Add src/lib/mapboxService.ts (geocode/reverse/autocomplete/search/directions via edge functions)
- [ ] Edge functions → Mapbox via gateway: compute-routes, geocoding, places-autocomplete, places-nearby, road-traffic
- [ ] Rewrite map components: MapCanvas, MapPickerModal, InteractiveMap, NortheastCulturalMap, IlpCheckGateMap
- [ ] RideCard static map → Mapbox static image
- [ ] Keep "Open in Google Maps" external links as-is (fine)
- [ ] Disconnect Google Maps connector (Mapbox ToS)
- [ ] E2E verify: search, route distance/time, pick-on-map, destination & ILP maps

## Queued
- TripWeave Guide RAG assistant: finish kb-ingest (33/76 docs), test assistant-chat + widget
