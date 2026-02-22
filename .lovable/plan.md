

## Move Transport & Rentals into the Plan Trip Page

### Overview
The Transport & Rentals content will be embedded as a new tab inside the Plan Trip page's existing tab system, and the standalone `/transport` route and its nav link will be removed.

### Changes

**1. Create a reusable Transport component**
- Extract the core content from `src/pages/TransportRentals.tsx` (vehicle cards, self-drive toggle, taxi union alert, booking CTA, trust strip) into a new component: `src/components/planner/TransportRentals.tsx`
- Remove the `<Header />`, hero section, and outer page wrapper since it will live inside a tab
- Keep all internal state (withDriver, selectedVehicle, destination, dates, WhatsApp booking)

**2. Add "Transport" tab to PlanTrip.tsx**
- Add a new `TabsTrigger` with a Car icon labeled "Transport" to the second row of tabs (making it a 5-column row, or reorganizing tabs into 2 rows of 4+5)
- Add a corresponding `TabsContent value="transport"` that renders the new `TransportRentals` component
- Import the Car icon (already imported) and the new component

**3. Remove standalone Transport page and nav link**
- Delete `src/pages/TransportRentals.tsx` (the standalone page)
- Remove the `/transport` route from `src/App.tsx`
- Remove `{ name: "Transport", href: "/transport" }` from the navigation array in `src/components/Header.tsx`

### Technical Details

**Tab layout adjustment** (in `src/pages/PlanTrip.tsx`):
- The current layout has two rows of 4 tabs each (8 total). Adding Transport makes 9 tabs.
- The second `TabsList` will change from `grid-cols-4` to `grid-cols-5` to accommodate: Suggest, Budget, Local Pilots, Hidden Gems, and Transport.

**Files modified:**
- `src/components/planner/TransportRentals.tsx` -- NEW (extracted component without page wrapper)
- `src/pages/PlanTrip.tsx` -- Add Transport tab trigger and content
- `src/App.tsx` -- Remove `/transport` route and import
- `src/components/Header.tsx` -- Remove "Transport" from navigation array

**File deleted:**
- `src/pages/TransportRentals.tsx`
