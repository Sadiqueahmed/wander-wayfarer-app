import { MAPBOX_TOKEN, isMapboxConfigured, SEARCH_COUNTRY, NORTHEAST_CENTER } from '@/config/mapbox';
import { searchGazetteer } from './northeast-gazetteer';

export interface MapboxGeocodeFeature {
  id: string;
  type: string;
  place_type: string[];
  relevance: number;
  text: string;
  place_name: string;
  center: [number, number]; // [lng, lat]
  geometry: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };
  context?: Array<{
    id: string;
    text: string;
    short_code?: string;
  }>;
}

export interface GeocodeResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

/**
 * Searches places using Mapbox Geocoding API v5, merged with
 * the Northeast India local gazetteer for dual-name resolution.
 *
 * - Soft proximity biasing toward Northeast India [92.9376, 26.2006]
 *   ensures mountain routes rank first while still returning national results.
 * - Local gazetteer entries (Sohra, Sela Pass, Dawki, etc.) are matched
 *   instantly and prepended to API results for zero-latency local hits.
 */
export async function searchPlaces(
  query: string,
  options?: {
    proximity?: [number, number]; // [lng, lat]
    limit?: number;
    country?: string;
    types?: string;
  }
): Promise<GeocodeResult[]> {
  const q = query.trim();
  if (!q) return [];

  // ── 1. Instant local gazetteer search (0ms, no network) ──
  const gazetteerResults = searchGazetteer(q, 3);

  // ── 2. Mapbox API search (async, network) ──
  let mapboxResults: GeocodeResult[] = [];

  if (isMapboxConfigured) {
    const limit = options?.limit ?? 6;
    const country = options?.country ?? SEARCH_COUNTRY;

    const url = new URL(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json`);
    url.searchParams.set('access_token', MAPBOX_TOKEN);
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('autocomplete', 'true');
    if (country) url.searchParams.set('country', country);
    if (options?.types) url.searchParams.set('types', options.types);

    // Soft proximity biasing: use caller-specified proximity, or default to
    // Northeast India center. This ranks nearby results higher without
    // excluding results from other parts of the country.
    const proximity = options?.proximity ?? NORTHEAST_CENTER;
    url.searchParams.set('proximity', `${proximity[0]},${proximity[1]}`);

    try {
      const res = await fetch(url.toString());
      if (res.ok) {
        const data = await res.json();
        const features: MapboxGeocodeFeature[] = data.features || [];
        mapboxResults = features.map((feat) => {
          const [lng, lat] = feat.center || feat.geometry.coordinates;
          return {
            id: feat.id,
            name: feat.text,
            address: feat.place_name,
            lat,
            lng,
          };
        });
      } else {
        const errText = await res.text();
        console.error('[Mapbox Geocoding] Error:', res.status, errText);
      }
    } catch (err) {
      console.error('[Mapbox Geocoding] Network error:', err);
    }
  } else {
    console.warn('[Mapbox] Token not configured. Geocoding request aborted.');
  }

  // ── 3. Merge: Gazetteer first, then Mapbox (deduplicated) ──
  const seen = new Set<string>();
  const merged: GeocodeResult[] = [];

  // Add gazetteer results first (highest priority for NE locations)
  for (const gr of gazetteerResults) {
    const key = `${gr.lat.toFixed(3)},${gr.lng.toFixed(3)}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(gr);
    }
  }

  // Add Mapbox results, skipping duplicates that are geographically close
  // to an already-added gazetteer entry
  for (const mr of mapboxResults) {
    const key = `${mr.lat.toFixed(3)},${mr.lng.toFixed(3)}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(mr);
    }
  }

  return merged;
}

/** Every feature type except 'postcode', so a spot is never named by its pin code. */
export const REVERSE_TYPES = 'address,poi,neighborhood,locality,place,district,region,country';

/**
 * Reverse geocodes coordinates [lng, lat] into a human-readable address.
 */
export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ address: string; name: string } | null> {
  if (!isMapboxConfigured) return null;

  try {
    const url = new URL(`https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json`);
    url.searchParams.set('access_token', MAPBOX_TOKEN);
    url.searchParams.set('limit', '1');
    // A named place, never a bare pin code: without types, Mapbox's first
    // match in India is often the postcode ("781008, Guwahati").
    url.searchParams.set('types', REVERSE_TYPES);

    const res = await fetch(url.toString());
    if (!res.ok) return null;

    const data = await res.json();
    const feat: MapboxGeocodeFeature | undefined = data.features?.[0];
    if (!feat) return null;

    return {
      name: feat.text,
      address: feat.place_name,
    };
  } catch (err) {
    console.error('[Mapbox Reverse Geocoding] Error:', err);
    return null;
  }
}
