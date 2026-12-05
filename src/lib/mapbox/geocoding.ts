import { MAPBOX_TOKEN, isMapboxConfigured, SEARCH_COUNTRY, NORTHEAST_CENTER } from '@/config/mapbox';
import { searchGazetteer } from './northeast-gazetteer';
import { lastKnownFix } from '@/lib/native/geo';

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
/* ------------------------------------------------------------------ */
/*  Mapbox Search Box: search-as-you-type for the place boxes (R1.28a) */
/* ------------------------------------------------------------------ */

const SEARCH_BOX_URL = 'https://api.mapbox.com/search/searchbox/v1';

/**
 * A Search Box suggestion. It has no coordinates until `retrievePlace` is
 * called for it, which also closes the billing session.
 */
export interface PlaceSuggestion {
  id: string;
  name: string;
  address: string;
  mapboxId: string;
}

/** A row in a place dropdown: a gazetteer hit (has coordinates) or a Search Box suggestion. */
export type SearchHit = GeocodeResult | PlaceSuggestion;

export const isSuggestion = (hit: SearchHit): hit is PlaceSuggestion =>
  typeof (hit as PlaceSuggestion).mapboxId === 'string';

/**
 * One billing session: the suggest calls for one box, ended by one retrieve.
 * Search Box bills per session, so start a new one after each pick.
 */
export const newSearchSession = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/** Bias toward the rider if we already know where they are; else the NE centre. */
export function searchProximity(): [number, number] {
  const fix = lastKnownFix();
  return fix ? [fix.lng, fix.lat] : NORTHEAST_CENTER;
}

/** Shortest readable address line for a suggestion. */
const suggestionAddress = (s: { full_address?: string; place_formatted?: string; name: string }) =>
  s.full_address || s.place_formatted || s.name;

const NOT_A_PLACE = new Set(['category', 'brand']);

/**
 * Search Box's full_address leaves out a POI's own name ("NH13, Dirang, …"
 * for Dirang Dzong). The planner names a stop from the address, so put the
 * name first, the way Geocoding v5's place_name did.
 */
export const withPlaceName = (name: string, address: string) =>
  !address ? name : address.toLowerCase().startsWith(name.trim().toLowerCase()) ? address : `${name}, ${address}`;

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * True when a suggestion's address is in the Northeast: by PIN (78xxxx,
 * 79xxxx; Sikkim 737xxx) or by state name. Search Box's proximity bias is
 * weak, so "kisama" otherwise lists West Bengal's "Kisamat" first.
 */
const NE_PIN = /\b(?:7[89]\d|737)\d{3}\b/;
const NE_STATE = /\b(assam|arunachal|meghalaya|nagaland|manipur|mizoram|tripura|sikkim)\b/i;
export const isNortheastAddress = (address: string) => NE_PIN.test(address) || NE_STATE.test(address);

/** Northeast suggestions first; order is otherwise kept. */
const northeastFirst = (list: PlaceSuggestion[]) => [
  ...list.filter((s) => isNortheastAddress(s.address)),
  ...list.filter((s) => !isNortheastAddress(s.address)),
];

/** Lowercase, accents stripped ("Kapamodzü" -> "kapamodzu"), split into words. */
const words = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const bigrams = (w: string) => {
  const out = new Set<string>();
  for (let i = 0; i < w.length - 1; i++) out.add(w.slice(i, i + 2));
  return out;
};

/** Two words are close: one starts the other, or same first letter and most letter pairs shared ("twang" ~ "tawang"). */
const closeWords = (a: string, b: string) => {
  if (a.startsWith(b) || b.startsWith(a)) return true;
  if (a[0] !== b[0]) return false;
  const x = bigrams(a);
  const y = bigrams(b);
  let shared = 0;
  x.forEach((g) => { if (y.has(g)) shared++; });
  return (2 * shared) / (x.size + y.size) >= 0.4;
};

/**
 * Search Box fills an empty answer with loose matches ("Park Street Area,
 * Kolkata" for "Kapamodzü Peak"). Keep a suggestion only if some typed word of
 * 3+ letters is close to a word in its name or address. A wrong row is worse
 * than none: the rider can still use Pick.
 */
export function looksLikeQuery(query: string, s: { name: string; address: string }): boolean {
  const typed = words(query).filter((w) => w.length >= 3);
  if (typed.length === 0) return true;
  const found = words(`${s.name} ${s.address}`);
  return typed.some((t) => found.some((f) => f.length >= 2 && closeWords(t, f)));
}

async function fetchSuggestions(
  q: string,
  options: { sessionToken: string; limit?: number; signal?: AbortSignal },
): Promise<{ remote: PlaceSuggestion[]; failed: boolean }> {
  const [lng, lat] = searchProximity();
  const url = new URL(`${SEARCH_BOX_URL}/suggest`);
  url.searchParams.set('q', q);
  url.searchParams.set('access_token', MAPBOX_TOKEN);
  url.searchParams.set('session_token', options.sessionToken);
  url.searchParams.set('country', SEARCH_COUNTRY.toUpperCase());
  url.searchParams.set('language', 'en');
  url.searchParams.set('limit', String(options.limit ?? 6));
  url.searchParams.set('proximity', `${lng},${lat}`);

  try {
    const res = await fetch(url.toString(), { signal: options.signal });
    if (!res.ok) {
      console.error('[Mapbox Search Box] suggest error:', res.status, await res.text());
      return { remote: [], failed: true };
    }
    const data = await res.json();
    const raw: Array<{
      mapbox_id: string;
      name: string;
      feature_type?: string;
      full_address?: string;
      place_formatted?: string;
    }> = data.suggestions || [];
    const remote = raw
      // "category" and "brand" rows ("Surf Spot") are searches, not places.
      .filter((s) => s.mapbox_id && s.name && !NOT_A_PLACE.has(s.feature_type ?? ''))
      .map((s) => ({ id: s.mapbox_id, mapboxId: s.mapbox_id, name: s.name, address: suggestionAddress(s) }))
      .filter((s) => looksLikeQuery(q, s));
    return { remote, failed: false };
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    console.error('[Mapbox Search Box] network error:', err);
    return { remote: [], failed: true };
  }
}

/**
 * Gazetteer hits first, then Search Box suggestions, Northeast ones first.
 * `failed` is true when Mapbox couldn't be reached, so the box can say so
 * instead of showing nothing.
 *
 * Search Box drops a place when a half-typed or extra last word follows it
 * ("kisama n", "kisama nagaland"). If nothing in the Northeast came back,
 * we ask once more without the last word (same session, so no extra cost).
 */
export async function suggestPlaces(
  query: string,
  options: { sessionToken: string; limit?: number; signal?: AbortSignal },
): Promise<{ hits: SearchHit[]; failed: boolean }> {
  const q = query.trim();
  if (!q) return { hits: [], failed: false };

  const local = searchGazetteer(q, 3);
  if (!isMapboxConfigured) return { hits: local, failed: false };

  const first = await fetchSuggestions(q, options);
  const failed = first.failed;
  let remote = first.remote;

  const words = q.split(/\s+/);
  if (!failed && local.length === 0 && words.length > 1 && !remote.some((s) => isNortheastAddress(s.address))) {
    const shorter = words.slice(0, -1).join(' ');
    const retry = await fetchSuggestions(shorter, options);
    const ne = retry.remote.filter((s) => isNortheastAddress(s.address));
    if (ne.length) remote = [...ne, ...remote.filter((r) => !ne.some((n) => n.mapboxId === r.mapboxId))];
  }

  remote = northeastFirst(remote).slice(0, options.limit ?? 6);

  // The gazetteer's names win: drop a suggestion that repeats one.
  const hits: SearchHit[] = [...local, ...remote.filter((r) => !local.some((l) => sameName(l.name, r.name)))];
  return { hits, failed: failed && local.length === 0 };
}

/** Coordinates for a picked suggestion. Ends the session. Null if Mapbox can't say. */
export async function retrievePlace(
  suggestion: PlaceSuggestion,
  sessionToken: string,
): Promise<GeocodeResult | null> {
  if (!isMapboxConfigured) return null;
  const url = new URL(`${SEARCH_BOX_URL}/retrieve/${encodeURIComponent(suggestion.mapboxId)}`);
  url.searchParams.set('access_token', MAPBOX_TOKEN);
  url.searchParams.set('session_token', sessionToken);
  try {
    const res = await fetch(url.toString());
    if (!res.ok) {
      console.error('[Mapbox Search Box] retrieve error:', res.status, await res.text());
      return null;
    }
    const data = await res.json();
    const f = data.features?.[0];
    const [lng, lat] = f?.geometry?.coordinates ?? [];
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const name: string = f.properties?.name || suggestion.name;
    return {
      id: suggestion.mapboxId,
      name,
      address: withPlaceName(name, f.properties?.full_address || f.properties?.place_formatted || suggestion.address),
      lat,
      lng,
    };
  } catch (err) {
    console.error('[Mapbox Search Box] retrieve network error:', err);
    return null;
  }
}

/**
 * The best single match for typed text (Enter without picking a row):
 * the top Search Box suggestion, retrieved; else the old Geocoding path.
 */
export async function resolvePlace(query: string): Promise<GeocodeResult | null> {
  const session = newSearchSession();
  const { hits } = await suggestPlaces(query, { sessionToken: session }).catch(() => ({ hits: [] as SearchHit[] }));
  const top = hits[0];
  if (top && !isSuggestion(top)) return top;
  if (top && isSuggestion(top)) {
    const got = await retrievePlace(top, session);
    if (got) return got;
  }
  return (await searchPlaces(query, { limit: 1 }))[0] ?? null;
}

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
