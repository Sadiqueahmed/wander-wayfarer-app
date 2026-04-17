
The user wants the "Pick Location on Map" feature to work gracefully even when Google Maps client-side is blocked by `ApiTargetBlockedMapError` (referrer restrictions or APIs disabled). Currently `MapPickerModal.tsx` calls `getGoogleMapsLoader()` and uses `google.maps.Map`, `Geocoder`, and `PlacesService` directly — when blocked, the modal shows a perpetual "Loading map..." spinner with no fallback.

## Plan

### 1. Detect map load failures in `MapPickerModal.tsx`
- Track loader state: `loading`, `ready`, `error`
- Listen for `gm_authFailure` (Google's global auth-failure callback) which fires for `ApiTargetBlockedMapError`
- On failure, switch the modal into "fallback mode"

### 2. Add a server-side fallback picker UI
When the client map is blocked, replace the map area with:
- A search input that calls the existing `geocoding` Supabase edge function (server-side, not affected by referrer restrictions)
- A list of result candidates (formatted address + coords) the user can click to select
- Manual lat/lng entry fields as a last resort
- Keep the existing "Confirm Location" button working with the selected result

### 3. Wire search through edge function
- Use `supabase.functions.invoke('geocoding', { body: { address: query } })`
- Parse `data.results[]` → display formatted_address + geometry.location
- Handle REQUEST_DENIED / empty results with a clear toast message

### 4. UX polish
- Show a friendly banner explaining "Map unavailable — search by address instead" when in fallback mode
- Reset state cleanly when modal opens/closes
- Keep currently selected location highlighted

### 5. End-to-end test
After implementation, test on `/plan`:
- Open Pick on Map → verify either map loads OR fallback search appears
- Search "Tawang" via fallback → pick a result → confirm coordinates flow back to RoutePlanner

## Files to change
- `src/components/planner/MapPickerModal.tsx` — add error detection, fallback UI with edge-function-powered search, manual coord entry

No edge function or schema changes needed — `geocoding` function already exists and works server-side.
