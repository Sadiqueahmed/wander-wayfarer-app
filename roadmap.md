# Roadmap

## Done
- Mapbox migration: all interactive maps (Plan Trip, Map Picker, Interactive Map, Cultural Map, ILP Check Gates, Destination Detail) now use Mapbox GL; search/geocoding/routing/traffic run through Mapbox edge functions; PDF/ride-card static images use Mapbox or styled fallback. Verified end to end (Guwahati → Shillong: 96 km, 4h, route drawn).

## Open
- RAG guide assistant: finish knowledge-base ingestion (was ~33/76 docs), then verify assistant-chat and the widget in the browser.
- Trip Co-Pilot: add Co-Pilot tab to second PlanTrip tab list, pass `importedDays` to DayByDay, fix Stop button, build + E2E.
- Nagaland ILP gate coordinates are approximate — need review against official sources.
- Google Maps connector: still linked only because the `translate` edge function uses its key for Google Translate. Migrate translate to its own key, then disconnect the Google Maps connector (Mapbox terms don't allow both in one project).
