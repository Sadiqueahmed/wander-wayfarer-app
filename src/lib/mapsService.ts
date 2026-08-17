/**
 * mapsService — resilient, server-backed Google Maps helpers.
 *
 * All calls go through Supabase Edge Functions which use the secured
 * Google Maps connector (server key). This keeps search, geocoding and
 * reverse-geocoding working even when the browser key is referrer-restricted.
 */
import { supabase } from '@/integrations/supabase/client';

export interface GeoResult {
  lat: number;
  lng: number;
  address: string;
  placeId?: string;
}

export interface PlaceSuggestion {
  placeId: string;
  mainText: string;
  secondaryText: string;
  description: string;
}

/** Forward geocode an address (or place id) via the secure edge function. */
export async function geocodeAddress(
  query: string,
  opts: { placeId?: string } = {}
): Promise<GeoResult[]> {
  const body = opts.placeId ? { placeId: opts.placeId } : { address: query };
  const { data, error } = await supabase.functions.invoke('geocoding', { body });
  if (error) throw error;
  return (data?.results ?? [])
    .map((r: any) => ({
      lat: r.geometry?.location?.lat,
      lng: r.geometry?.location?.lng,
      address: r.formatted_address,
      placeId: r.place_id,
    }))
    .filter((r: GeoResult) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
}

/** Reverse geocode coordinates into a human readable address. */
export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const { data, error } = await supabase.functions.invoke('geocoding', {
      body: { latlng: `${lat},${lng}` },
    });
    if (error) throw error;
    const address = data?.results?.[0]?.formatted_address;
    if (address) return address;
  } catch (err) {
    console.warn('[maps] reverse geocode failed, using coordinates', err);
  }
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

/** Place autocomplete suggestions (Places API New) via the secure edge function. */
export async function autocompletePlaces(input: string): Promise<PlaceSuggestion[]> {
  if (!input.trim()) return [];
  const { data, error } = await supabase.functions.invoke('places-autocomplete', {
    body: { input: input.trim() },
  });
  if (error) throw error;
  return (data?.suggestions ?? [])
    .map((s: any) => s.placePrediction)
    .filter(Boolean)
    .map((p: any) => ({
      placeId: p.placeId,
      mainText: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
      secondaryText: p.structuredFormat?.secondaryText?.text ?? '',
      description: p.text?.text ?? '',
    }));
}

/** Search a place by free text and resolve it to coordinates. */
export async function searchPlaces(query: string, limit = 8): Promise<GeoResult[]> {
  try {
    const suggestions = await autocompletePlaces(query);
    if (suggestions.length) {
      const resolved = await Promise.all(
        suggestions.slice(0, limit).map(async (s) => {
          try {
            const [hit] = await geocodeAddress(s.description, { placeId: s.placeId });
            return hit ? { ...hit, address: hit.address || s.description } : null;
          } catch {
            return null;
          }
        })
      );
      const list = resolved.filter(Boolean) as GeoResult[];
      if (list.length) return list;
    }
  } catch (err) {
    console.warn('[maps] autocomplete failed, falling back to geocoding', err);
  }
  return (await geocodeAddress(query)).slice(0, limit);
}
