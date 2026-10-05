# Make Start/End Location Search Behave Like Google Maps

The secure place-search backend is confirmed working (a live test for "Tawa" returned Tawang, Tawang Monastery, etc.). What is missing is the Google-Maps-like *behaviour* in the input itself, on the Plan Trip start/end boxes (and the same shared component used on the homepage).

## Gaps found in the current search box

1. **Every keystroke fires a request** — no debounce, so results can arrive out of order and the list flickers/lags.
2. **Recent searches only appear on an empty box.** Google keeps showing your history *while you type*, matched against the letters entered. Right now history disappears the moment you type a letter.
3. **History has no coordinates.** Clicking a recent search only refills the text and re-searches; it does not re-select the place, so a second click is always needed.
4. **No typed-letter highlighting** in suggestions (Google bolds the matched part).
5. **No "searching…" state or "no results" message** in the dropdown — an empty box looks broken while a request is in flight.
6. **Dropdown does not scroll the highlighted item into view** with arrow keys, and clicks can be lost to the blur timeout on slower taps.

## What will be built

Improvements to the shared location search component used by Start location, End location, added stops, and the homepage From/To:

- **Debounced search** (~250ms) with stale-response cancellation, so only the latest keystroke's results render.
- **History + suggestions merged like Google Maps**: recent places are stored with their coordinates and place ID, shown at the top of the dropdown (clock icon) filtered by what you typed, followed by live Google suggestions (pin icon), de-duplicated.
- **One-tap recent selection** — picking a history entry resolves instantly from the stored coordinates, no second lookup.
- **Bold matched letters** in both main and secondary text of every suggestion.
- **Dropdown states**: inline spinner row while searching, "No matching places" when a query returns nothing, and a clear message if the search service is unavailable with the map-picker fallback still offered.
- **Keyboard parity**: Up/Down cycles the merged list with the active row scrolled into view, Enter selects, Escape closes, Tab closes without stealing selection.
- **Region bias toward India / Northeast** on the query so local places rank first, matching how it worked before.

## Verification (end to end)

Run a browser pass on /plan that:
- types partial text into Start location and End location, and confirms suggestions appear per keystroke without flicker;
- selects a suggestion in each and confirms the field fills with the full address and coordinates resolve (no "Use typed location" warning left behind);
- reloads the page, retypes the first letters, and confirms the previously used place is offered from history and selects in one click;
- calculates the route and confirms distance/duration render;
- captures screenshots and reports any console/network errors.

## Technical notes

- Files touched: `src/components/planner/PlacesAutocomplete.tsx` (main), with a small localStorage helper for coordinate-bearing history. `RoutePlanner.tsx` and `Hero.tsx` keep their existing props contract, so no changes needed there.
- Search continues to go through the existing `places-autocomplete` edge function (secured Google Maps connector); place details/geocoding fallback chain stays as is.
- No database or edge function changes.
