/**
 * Mapbox Configuration
 *
 * The Mapbox public token (pk.) is safe for browser use. Protect it with
 * URL restrictions in the Mapbox account dashboard.
 */

import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useState, useEffect } from 'react';

// Mapbox public token (pk.) — provided by the Mapbox connector
export const MAPBOX_PUBLIC_TOKEN =
  import.meta.env.VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN || '';

if (!MAPBOX_PUBLIC_TOKEN) {
  console.warn('[TripWeave] Mapbox public token is not set. Map features will not work.');
}

if (MAPBOX_PUBLIC_TOKEN) {
  mapboxgl.accessToken = MAPBOX_PUBLIC_TOKEN;
}

// Default map center (India)
export const DEFAULT_MAP_CENTER = { lat: 20.5937, lng: 78.9629 };
// Default zoom level
export const DEFAULT_MAP_ZOOM = 5;
// Northeast India focus (used for search biasing)
export const NORTHEAST_CENTER = { lat: 26.2, lng: 92.5 };

// Base map style
export const MAPBOX_STYLE = 'mapbox://styles/mapbox/outdoors-v12';

export const isMapboxConfigured = !!MAPBOX_PUBLIC_TOKEN;

export class MapboxConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MapboxConfigError';
  }
}

/** Returns the configured mapbox-gl module (access token already applied). */
export function getMapbox(): Promise<typeof mapboxgl> {
  if (!isMapboxConfigured) {
    return Promise.reject(
      new MapboxConfigError('Mapbox public token is not configured.')
    );
  }
  return Promise.resolve(mapboxgl);
}

// ─── React Hook: useMapbox ─────────────────────────────────────
interface UseMapboxResult {
  isLoaded: boolean;
  error: string | null;
  mapboxgl: typeof mapboxgl | null;
}

export function useMapbox(): UseMapboxResult {
  const [state, setState] = useState<UseMapboxResult>({
    isLoaded: isMapboxConfigured,
    error: isMapboxConfigured ? null : 'Mapbox public token is not configured.',
    mapboxgl: isMapboxConfigured ? mapboxgl : null,
  });

  useEffect(() => {
    if (state.isLoaded || state.error) return;
    getMapbox()
      .then((mb) => setState({ isLoaded: true, error: null, mapboxgl: mb }))
      .catch((err) =>
        setState({
          isLoaded: false,
          error: err instanceof Error ? err.message : 'Failed to load Mapbox.',
          mapboxgl: null,
        })
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return state;
}

// ─── Coordinate validation helper ──────────────────────────────
export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat !== 0 &&
    lng !== 0 &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

// ─── Marker element helpers ────────────────────────────────────
/** A round colored pin with an optional text label (S / E / A / B …). */
export function createDotMarkerEl(color: string, label?: string, size = 26): HTMLDivElement {
  const el = document.createElement('div');
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = '50%';
  el.style.background = color;
  el.style.border = '3px solid #ffffff';
  el.style.boxShadow = '0 1px 4px rgba(0,0,0,0.4)';
  el.style.display = 'flex';
  el.style.alignItems = 'center';
  el.style.justifyContent = 'center';
  el.style.color = '#ffffff';
  el.style.fontWeight = '700';
  el.style.fontSize = `${Math.round(size * 0.42)}px`;
  el.style.cursor = 'pointer';
  if (label) el.textContent = label;
  return el;
}

/** A teardrop pin built from an inline SVG (for image-style markers). */
export function createPinMarkerEl(svgDataUrl: string, width = 26, height = 33): HTMLDivElement {
  const el = document.createElement('div');
  const img = document.createElement('img');
  img.src = svgDataUrl;
  img.width = width;
  img.height = height;
  img.style.display = 'block';
  el.appendChild(img);
  el.style.cursor = 'pointer';
  return el;
}
