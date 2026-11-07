import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { isMapboxConfigured, MAPBOX_NOT_CONFIGURED_MESSAGE, MAPBOX_TOKEN } from '@/config/mapbox';

/**
 * The parts of the Mapbox setup that need the mapbox-gl library itself.
 * Kept apart from `@/config/mapbox` (plain constants) so that search and
 * geocoding helpers don't pull ~1.8 MB of map code into the first page load.
 * Only map components import this file, and they live in lazy-loaded pages.
 */

/**
 * Lightweight hook that exposes a token-configured `mapboxgl` module.
 * Mapbox GL is loaded with this module, so it is ready as soon as a token exists.
 */
export function useMapbox(): {
  isLoaded: boolean;
  error: string | null;
  mapboxgl: typeof mapboxgl | null;
} {
  if (!isMapboxConfigured) {
    return { isLoaded: false, error: MAPBOX_NOT_CONFIGURED_MESSAGE, mapboxgl: null };
  }
  if (!mapboxgl.accessToken) mapboxgl.accessToken = MAPBOX_TOKEN;
  return { isLoaded: true, error: null, mapboxgl };
}

/**
 * Creates a map, returning null instead of throwing when WebGL is unavailable.
 * `new mapboxgl.Map()` throws synchronously in that case, which would otherwise
 * crash the whole page through the error boundary.
 */
export function createMapSafely(options: mapboxgl.MapOptions): mapboxgl.Map | null {
  try {
    return new mapboxgl.Map(options);
  } catch (err) {
    console.warn('[Mapbox GL] Map could not start:', err);
    return null;
  }
}
