import { reverseGeocode } from '@/lib/mapbox/geocoding';
import { getPosition, type GeoError } from '@/lib/native/geo';
import type { PlanTarget } from '@/lib/planner/prefill';

/* ------------------------------------------------------------------ */
/*  The rider's current location, named, for a trip's starting point.  */
/* ------------------------------------------------------------------ */

const LOCATE_TIMEOUT_MS = 10_000;

const PIN_CODE = /\b\d{6}\b/g;

/**
 * "Lachumiere, Shillong, Meghalaya 793001, India" → "Lachumiere, Shillong".
 * Pin codes are dropped: "781008, Guwahati, Assam" → "Guwahati, Assam".
 */
export const shortAddress = (address: string) =>
  address
    .split(',')
    .map((part) => part.replace(PIN_CODE, '').trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(', ');

export type Located = Required<PlanTarget> & { address: string };
export type LocateResult = { ok: true; here: Located } | { ok: false; reason: GeoError };

const GEO_ERRORS: readonly GeoError[] = ['denied', 'off', 'timeout', 'unavailable', 'unsupported'];

/** Where the rider is, named; or why we couldn't tell. */
export async function locateOrWhy(): Promise<LocateResult> {
  let lat: number;
  let lng: number;
  try {
    ({ lat, lng } = await getPosition({
      enableHighAccuracy: false,
      timeout: LOCATE_TIMEOUT_MS,
      maximumAge: 5 * 60_000,
    }));
  } catch (e) {
    return { ok: false, reason: GEO_ERRORS.includes(e as GeoError) ? (e as GeoError) : 'unavailable' };
  }
  const place = await reverseGeocode(lat, lng).catch(() => null);
  const address = place?.address ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  return { ok: true, here: { name: place ? shortAddress(place.address) : 'My location', lat, lng, address } };
}

/** Where the rider is, or null if they deny it, it times out or isn't supported. */
export async function locate(): Promise<Required<PlanTarget> | null> {
  const r = await locateOrWhy();
  return r.ok ? { name: r.here.name, lat: r.here.lat, lng: r.here.lng } : null;
}

/** What to tell the rider when we couldn't find them, and what to do instead. */
export function locateErrorMessage(reason: GeoError): string {
  switch (reason) {
    case 'denied':
      return 'Location is blocked for Ridgeloom. Allow it in your browser or phone settings, or type where you’re starting.';
    case 'off':
      return 'Your phone’s location is off. Turn it on, or type where you’re starting.';
    case 'timeout':
      return 'No GPS fix in time. Try again in the open, or type where you’re starting.';
    default:
      return 'We couldn’t get your location. Type where you’re starting, or pick it on the map.';
  }
}
