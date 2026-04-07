

# Fix Plan: Google Maps Integration — Complete Repair

## Problem Summary
The Google Maps API key (`AIzaSyCtIRHGWtQrWOeBHFYIaBqTiyRq4R2uBf8`) does **not** have the required APIs enabled in Google Cloud Console. Console errors confirm:
- `ApiNotActivatedMapError` — Maps JavaScript API not activated
- `REQUEST_DENIED` — Geocoding API not activated
- AutocompleteService loads but returns zero predictions
- All geocoding (client + edge function) fails with REQUEST_DENIED

**This means no code fix alone can make maps work.** The API key must have these APIs enabled in Google Cloud Console:
1. Maps JavaScript API
2. Places API
3. Geocoding API
4. Directions API

## What the User Must Do (prerequisite)
Go to [Google Cloud Console](https://console.cloud.google.com/apis/library) for the project associated with key `AIzaSyCtIRHGWtQrWOeBHFYIaBqTiyRq4R2uBf8` and enable:
- **Maps JavaScript API**
- **Places API (new)**
- **Geocoding API**
- **Directions API**

Without this, no code change will fix the issue.

## Code Fixes (to harden once APIs are enabled)

### 1. Stop resetting coordinates on every keystroke
**File**: `src/components/planner/RoutePlanner.tsx` (lines 591-600)

Currently, `onChange` resets `lat: 0, lng: 0` on **every character typed**, which immediately marks the location as unresolved and triggers the yellow pulsing dot + debounced geocoding (which then fails). 

**Fix**: Only reset coordinates when the typed text actually diverges from the previously resolved name. Track a "last resolved name" so that minor edits (e.g., backspace + retype) don't wipe valid coords unnecessarily. Also, remove the debounced geocoding on manual typing — coordinates should only come from selecting an autocomplete suggestion or using the map picker.

### 2. Add edge-function geocoding fallback in PlacesAutocomplete
**File**: `src/components/planner/PlacesAutocomplete.tsx`

When both `PlacesService.getDetails` and client-side `Geocoder` fail (as they do with a restricted key), add a third fallback that calls the Supabase `geocoding` edge function with the `placeId`. This way, even if the client-side Google APIs are restricted, the server-side key (which may be different/unrestricted) can still resolve coordinates.

Also surface a user-friendly error state in the autocomplete when the API is completely non-functional, instead of silently showing nothing.

### 3. Improve MapCanvas error messaging
**File**: `src/components/planner/MapCanvas.tsx`

The current error message says "API key may be invalid or restricted" which is vague. Update to detect the specific `ApiNotActivatedMapError` and show a more actionable message: "The Maps JavaScript API is not enabled for this project. Please enable it in Google Cloud Console."

### 4. Prevent aggressive "Coordinates unavailable" toast
**File**: `src/components/planner/RoutePlanner.tsx`

The debounced geocoding fires on every keystroke and shows a destructive toast when it fails. This is disruptive UX. Change the debounce to only fire when the user stops typing AND the field loses focus (blur event), or remove it entirely and rely solely on autocomplete selection + map picker for coordinate resolution.

### 5. AI Optimize Route button — already correctly gated
The existing `canOptimizeRoute` logic and `handleOptimizeRouteClick` validation are correctly implemented. No changes needed here.

## Technical Details

### Files to modify:
1. **`src/components/planner/RoutePlanner.tsx`** — Remove coord reset on keystroke; remove debounced geocoding on manual input; only reset coords when user clears the field entirely
2. **`src/components/planner/PlacesAutocomplete.tsx`** — Add Supabase edge function fallback for geocoding; improve error UX when API is non-functional
3. **`src/components/planner/MapCanvas.tsx`** — Better error detection and messaging

### Data flow after fix:
```text
User types → Autocomplete suggestions appear (if API enabled)
User selects suggestion → getDetails (geometry) → success? done
                                                 → fail? Geocoder fallback
                                                 → fail? Edge function fallback
                                                 → fail? Show "use map picker" toast
User uses map picker → click on map → reverse geocode → coords saved
```

