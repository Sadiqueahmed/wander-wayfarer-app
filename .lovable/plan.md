

# Travel-Themed Splash Loader for TripWeave

## What We'll Build
A beautiful full-screen splash loader that displays on initial app load, featuring the TripWeave logo (Globe icon + text), a travel-themed animation (compass/route path), and smooth fade-out transition before revealing the app.

## Design
- **Full-screen overlay** with forest-green gradient background (`--forest` to `--river` tones)
- **Centered TripWeave logo**: Globe icon + "TripWeave" text with subtle glow
- **Animated route line**: A dashed path that draws itself (SVG stroke-dashoffset animation) — evokes a travel route on a map
- **Pulsing compass ring** around the Globe icon
- **"Planning your journey..."** tagline with typing/fade effect
- **Smooth exit**: After ~2 seconds, the loader fades out and scales slightly, revealing the app underneath

## Technical Plan

### 1. Create `src/components/SplashLoader.tsx`
- Full-screen fixed overlay with z-50
- Globe icon from lucide-react centered with a rotating compass ring (CSS animation)
- SVG animated dashed route path curving across the background
- "TripWeave" brand text below the icon
- Uses `useState` + `useEffect` with a ~2s timer → triggers fade-out animation → calls `onComplete` callback
- All animations via CSS keyframes (no extra deps)

### 2. Update `src/App.tsx`
- Add `showSplash` state, default `true`
- Render `<SplashLoader onComplete={() => setShowSplash(false)} />` when true
- Render main app content always (behind loader) so it loads in parallel

### 3. Add keyframes to `src/index.css`
- `@keyframes compass-spin` — slow rotation for compass ring
- `@keyframes route-draw` — stroke-dashoffset for the SVG path
- `@keyframes splash-fade-out` — opacity + scale exit transition

