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
// Loaded from environment variable — set VITE_GOOGLE_MAPS_API_KEY in your .env file
export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

if (!GOOGLE_MAPS_API_KEY) {
  console.warn(
    '[TripWeave] VITE_GOOGLE_MAPS_API_KEY is not set. Google Maps features will not work. ' +
    'Add it to your .env file: VITE_GOOGLE_MAPS_API_KEY=your_key_here'
  );
}

// Default map center (India)
export const DEFAULT_MAP_CENTER = { lat: 20.5937, lng: 78.9629 };

// Default zoom level
export const DEFAULT_MAP_ZOOM = 5;

// Map libraries to load
export const GOOGLE_MAPS_LIBRARIES = ['places', 'geometry', 'drawing'] as const;

// Map styling options
export const MAP_STYLES = {
  default: [],
  dark: [
    { elementType: 'geometry', stylers: [{ color: '#242f3e' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#242f3e' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] }
  ]
};

// Whether the API key is configured
export const isGoogleMapsConfigured = !!GOOGLE_MAPS_API_KEY;

// Custom error class for Google Maps configuration issues
export class GoogleMapsConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoogleMapsConfigError';
  }
}

// Singleton loader instance - ensures Google Maps is only loaded once
let loaderInstance: Loader | null = null;
let loadPromise: Promise<typeof google> | null = null;

export function getGoogleMapsLoader(): Promise<typeof google> {
  if (!isGoogleMapsConfigured) {
    return Promise.reject(
      new GoogleMapsConfigError(
        'Google Maps API key is not configured. Please add VITE_GOOGLE_MAPS_API_KEY to your .env file.'
      )
    );
  }

  if (loadPromise) return loadPromise;

  loaderInstance = new Loader({
    apiKey: GOOGLE_MAPS_API_KEY,
    version: 'weekly',
    libraries: GOOGLE_MAPS_LIBRARIES as any,
  });

  loadPromise = loaderInstance.load();
  return loadPromise;
}

// Reset the loader (useful for retrying after config changes or errors)
export function resetGoogleMapsLoader(): void {
  loaderInstance = null;
  loadPromise = null;
}
