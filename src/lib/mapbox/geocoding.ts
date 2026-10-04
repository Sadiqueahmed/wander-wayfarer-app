import { MAPBOX_TOKEN, isMapboxConfigured, SEARCH_COUNTRY } from '@/config/mapbox';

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
 * Searches places using Mapbox Geocoding API v5.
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

  if (!isMapboxConfigured) {
    console.warn('[Mapbox] Token not configured. Geocoding request aborted.');
    return [];
  }

  const limit = options?.limit ?? 6;
  const country = options?.country ?? SEARCH_COUNTRY;
  const url = new URL(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json`);
  url.searchParams.set('access_token', MAPBOX_TOKEN);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('autocomplete', 'true');
  if (country) url.searchParams.set('country', country);
  if (options?.types) url.searchParams.set('types', options.types);
  if (options?.proximity) {
    url.searchParams.set('proximity', `${options.proximity[0]},${options.proximity[1]}`);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    const errText = await res.text();
    console.error('[Mapbox Geocoding] Error:', res.status, errText);
    return [];
  }

  const data = await res.json();
  const features: MapboxGeocodeFeature[] = data.features || [];

  return features.map((feat) => {
    const [lng, lat] = feat.center || feat.geometry.coordinates;
    return {
      id: feat.id,
      name: feat.text,
      address: feat.place_name,
      lat,
      lng,
    };
  });
}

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
