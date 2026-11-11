import { reverseGeocode } from '@/lib/mapbox/geocoding';
import { getPosition } from '@/lib/native/geo';
import type { PlanTarget } from '@/lib/planner/prefill';

/* ------------------------------------------------------------------ */
/*  The rider's current location, named, for a trip's starting point.  */
/* ------------------------------------------------------------------ */

const LOCATE_TIMEOUT_MS = 10_000;

/** "Lachumiere, Shillong, Meghalaya 793001, India" → "Lachumiere, Shillong". */
const shortAddress = (address: string) => address.split(',').slice(0, 2).join(',').trim();

/** Where the rider is, or null if they deny it, it times out or isn't supported. */
export async function locate(): Promise<Required<PlanTarget> | null> {
  try {
    const { lat, lng } = await getPosition({
      enableHighAccuracy: false,
      timeout: LOCATE_TIMEOUT_MS,
      maximumAge: 5 * 60_000,
    });
    const place = await reverseGeocode(lat, lng).catch(() => null);
    return { name: place ? shortAddress(place.address) : 'My location', lat, lng };
  } catch {
    return null;
  }
}
