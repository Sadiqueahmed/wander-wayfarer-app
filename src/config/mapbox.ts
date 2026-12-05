/**
 * Mapbox configuration — single source of truth for map settings.
 *
 * The Mapbox public token (pk.*) is safe to ship to the browser. Protect it
 * with URL restrictions in the Mapbox dashboard:
 * https://account.mapbox.com/access-tokens/
 */

export const MAPBOX_TOKEN: string = import.meta.env.VITE_MAPBOX_TOKEN ?? '';
import { EARTH } from "@/lib/palette";

export const isMapboxConfigured = MAPBOX_TOKEN.startsWith('pk.');

if (!isMapboxConfigured) {
  console.warn(
    '[Ridgeloom] VITE_MAPBOX_TOKEN is missing or not a public (pk.) token. ' +
      'Maps, search and routing will be unavailable.',
  );
}

export const MAPBOX_NOT_CONFIGURED_MESSAGE =
  'Map is not configured. Add VITE_MAPBOX_TOKEN (a pk.* public token) to your .env file and restart the dev server.';

/** Map styles. Outdoors shows terrain/contours — ideal for mountain road trips. */
export const MAP_STYLES = {
  outdoors: 'mapbox://styles/mapbox/outdoors-v12',
  streets: 'mapbox://styles/mapbox/streets-v12',
  satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
  light: 'mapbox://styles/mapbox/light-v11',
  dark: 'mapbox://styles/mapbox/dark-v11',
} as const;

export type MapStyleKey = keyof typeof MAP_STYLES;

/** Streets reads like Google Maps: clear roads and village names. Terrain (outdoors) is one tap away in the planner. */
export const DEFAULT_MAP_STYLE: MapStyleKey = 'streets';

/** What the style switches call each style. */
export const MAP_STYLE_LABELS: Record<MapStyleKey, string> = {
  streets: 'Map',
  satellite: 'Satellite',
  outdoors: 'Terrain',
  light: 'Light',
  dark: 'Dark',
};

/** Centre of India — used when no context is available. */
export const INDIA_CENTER: [number, number] = [78.9629, 20.5937]; // [lng, lat]
/** Centre of Northeast India — the app's primary region. */
export const NORTHEAST_CENTER: [number, number] = [92.9376, 26.2006]; // [lng, lat]
export const DEFAULT_ZOOM = 5;

/** Bias search results toward India. */
export const SEARCH_COUNTRY = 'in';

/** Brand colours used on the map. */
export const MAP_COLORS = {
  start: EARTH.forest,
  end: EARTH.clay, // destination in the brand rust, not the SOS red
  waypoint: EARTH.river,
  route: EARTH.amber, // the active route
  routeCasing: '#7C2D12', // dark clay outline under the amber route
  fuel: EARTH.slate,
  food: EARTH.ochre,
  picker: EARTH.clay,
} as const;

/** Returns true if lat/lng are finite, in range, and not the (0,0) "unset" sentinel. */
export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/** Default style URL used by standalone map widgets. */
export const MAPBOX_STYLE: string = MAP_STYLES[DEFAULT_MAP_STYLE];

/** Creates a DOM element rendering an image pin, for use with `new mapboxgl.Marker({ element })`. */
export function createPinMarkerEl(src: string, width = 30, height = 38): HTMLElement {
  const el = document.createElement('div');
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  el.style.backgroundImage = `url("${src}")`;
  el.style.backgroundSize = 'contain';
  el.style.backgroundRepeat = 'no-repeat';
  el.style.cursor = 'pointer';
  return el;
}

/** Shown when the browser can't start Mapbox GL (WebGL off/unsupported, GPU blocklisted). */
export const MAP_DEVICE_UNSUPPORTED_MESSAGE =
  "Your browser couldn't start the interactive map (WebGL is turned off or unsupported). Everything else on this page still works.";
