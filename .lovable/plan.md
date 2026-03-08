

## Move Transport & Rentals into Plan Trip Page

### What changes
The Transport & Rentals page will become a tab inside the Plan Trip page, and will be removed from the navbar and routing.

### Changes

**1. Create `src/components/planner/TransportRentals.tsx`**
- Extract all content from the current page (`src/pages/TransportRentals.tsx`), removing the `<Header />`, hero section, and outer `min-h-screen` wrapper
- Keep all internal state and logic (vehicle cards, self-drive toggle, taxi union alert, booking CTA, trust strip)

**2. Add "Transport" tab in `src/pages/PlanTrip.tsx`**
- Change the second `TabsList` from `grid-cols-4` to `grid-cols-5`
- Add a new `TabsTrigger value="transport"` with the `Car` icon (already imported) after "Hidden Gems"
- Add a `TabsContent value="transport"` rendering the new `TransportRentals` component

**3. Remove standalone page and nav link**
- Delete `src/pages/TransportRentals.tsx`
- Remove the `/transport` route and import from `src/App.tsx`
- Remove `{ name: "Transport", href: "/transport" }` from the navigation array in `src/components/Header.tsx`

### Files
| File | Action |
|------|--------|
| `src/components/planner/TransportRentals.tsx` | Create (extracted component) |
| `src/pages/PlanTrip.tsx` | Edit (add tab trigger + content) |
| `src/App.tsx` | Edit (remove route) |
| `src/components/Header.tsx` | Edit (remove nav link) |
| `src/pages/TransportRentals.tsx` | Delete |

