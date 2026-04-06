/**
 * Google Maps Configuration
 * 
 * The Google Maps JavaScript API key is a PUBLISHABLE key that's safe to include
 * in client-side code. It should be protected by:
 * 1. HTTP referrer restrictions (set in Google Cloud Console)
 * 2. API restrictions (limit to Maps JavaScript API, Places API, Geocoding API)
 */

import { Loader } from '@googlemaps/js-api-loader';

// Google Maps JavaScript API key (publishable/public key)
// Falls back to the project key if VITE env var is not set at build time
const ENV_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';
const FALLBACK_KEY = 'AIzaSyCtIRHGWtQrWOeBHFYIaBqTiyRq4R2uBf8';

export const GOOGLE_MAPS_API_KEY = ENV_KEY.length > 0 ? ENV_KEY : FALLBACK_KEY;
export const isGoogleMapsConfigured = GOOGLE_MAPS_API_KEY.length > 0;

// Default map center (India)
export const DEFAULT_MAP_CENTER = { lat: 20.5937, lng: 78.9629 };

// Default zoom level
export const DEFAULT_MAP_ZOOM = 5;

// Map libraries to load
export const GOOGLE_MAPS_LIBRARIES = ['places', 'geometry', 'drawing', 'marker'] as const;

// Map styling options
export const MAP_STYLES = {
  default: [],
  dark: [
    { elementType: 'geometry', stylers: [{ color: '#242f3e' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#242f3e' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] }
  ]
};

// Singleton loader instance - ensures Google Maps is only loaded once
let loaderInstance: Loader | null = null;
let loadPromise: Promise<typeof google> | null = null;

export class GoogleMapsConfigError extends Error {
  constructor(message = 'Google Maps is unavailable right now. Please check the API key configuration.') {
    super(message);
    this.name = 'GoogleMapsConfigError';
  }
}

export function getGoogleMapsLoader(): Promise<typeof google> {
  if (loadPromise) return loadPromise;

  if (!isGoogleMapsConfigured) {
    return Promise.reject(
      new GoogleMapsConfigError('Missing VITE_GOOGLE_MAPS_API_KEY. Add it in your project settings to enable maps.')
    );
  }

  loaderInstance = new Loader({
    apiKey: GOOGLE_MAPS_API_KEY,
    version: 'weekly',
    libraries: GOOGLE_MAPS_LIBRARIES as any,
  });

  loadPromise = loaderInstance.load().catch((error) => {
    loadPromise = null;
    loaderInstance = null;
    throw error;
  });

  return loadPromise;
}

/**
 * Reset the loader so the next call to getGoogleMapsLoader() starts fresh.
 * Useful for "Reload Map" buttons after transient failures.
 */
export function resetGoogleMapsLoader() {
  loadPromise = null;
  loaderInstance = null;
}
