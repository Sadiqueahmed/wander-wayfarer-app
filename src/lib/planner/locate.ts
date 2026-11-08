import { reverseGeocode } from '@/lib/mapbox/geocoding';
import type { PlanTarget } from '@/lib/planner/prefill';

/* ------------------------------------------------------------------ */
/*  The rider's current location, named, for a trip's starting point.  */
/* ------------------------------------------------------------------ */

const LOCATE_TIMEOUT_MS = 10_000;

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: LOCATE_TIMEOUT_MS,
      maximumAge: 5 * 60_000,
    });
  });
}

/** "Lachumiere, Shillong, Meghalaya 793001, India" → "Lachumiere, Shillong". */
const shortAddress = (address: string) => address.split(',').slice(0, 2).join(',').trim();

/** Where the rider is, or null if they deny it, it times out or isn't supported. */
export async function locate(): Promise<Required<PlanTarget> | null> {
  try {
    const pos = await currentPosition();
    const { latitude: lat, longitude: lng } = pos.coords;
    const place = await reverseGeocode(lat, lng).catch(() => null);
    return { name: place ? shortAddress(place.address) : 'My location', lat, lng };
  } catch {
    return null;
  }
}
