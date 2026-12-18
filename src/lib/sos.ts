/**
 * SOS helpers (P7.1): emergency types, the official numbers, and the
 * no-data fallbacks (a call, or an SMS with the rider's location).
 * Pure functions (plus `locateForSos`), so they can be tested and used offline.
 */
import { watchPosition, type GeoError } from "@/lib/native/geo";
import { haversineKm } from "@/lib/geo/corridor";

export interface SosTypeOption {
  value: string;
  label: string;
}

/** What went wrong. "other" is the default so sending never needs an extra tap. */
export const SOS_TYPES: SosTypeOption[] = [
  { value: "other", label: "Need help" },
  { value: "accident", label: "Accident" },
  { value: "medical", label: "Medical" },
  { value: "breakdown", label: "Breakdown" },
  { value: "flat_tire", label: "Flat tyre" },
  { value: "fuel", label: "Out of fuel" },
  { value: "lost", label: "Lost or stranded" },
];

export const DEFAULT_SOS_TYPE = "other";

/**
 * After a breakdown or flat-tyre SOS is closed we ask "Who fixed it?" (P7.4b),
 * so the mechanic or puncture shop gets added for the next rider.
 */
export function fixedByKind(sosType: string): "mechanic" | "puncture" | null {
  if (sosType === "breakdown") return "mechanic";
  if (sosType === "flat_tire") return "puncture";
  return null;
}

/** Plain label for a stored sos_type, including older values. */
export function sosTypeLabel(type: string): string {
  return SOS_TYPES.find((t) => t.value === type)?.label ?? "Need help";
}

export interface EmergencyNumber {
  label: string;
  number: string;
}

/** India's national numbers. 112 works on any network, even without a SIM. */
export const EMERGENCY_NUMBERS: EmergencyNumber[] = [
  { label: "All emergencies", number: "112" },
  { label: "Ambulance", number: "108" },
  { label: "Women's helpline", number: "1091" },
  { label: "Highway emergency (NHAI)", number: "1033" },
];

/**
 * For printed and exported trip packs: the national numbers plus police, fire
 * and the tourist helpline. State and hospital numbers aren't listed: nobody
 * had checked them, and two copies in the code disagreed (P7.3). Checked local
 * help is on /road under help points.
 */
export const PRINTED_EMERGENCY_NUMBERS: EmergencyNumber[] = [
  ...EMERGENCY_NUMBERS,
  { label: "Police", number: "100" },
  { label: "Fire", number: "101" },
  { label: "Tourist helpline", number: "1363" },
];

const round5 = (n: number) => Number(n.toFixed(5));

/** A Google Maps link to a point. Opens in the Maps app on phones. */
export function mapsLink(lat: number, lng: number): string {
  return `https://maps.google.com/?q=${round5(lat)},${round5(lng)}`;
}

/** The SMS text: works with no data, only a phone signal. */
export function sosSmsBody(lat: number, lng: number, type: string = DEFAULT_SOS_TYPE): string {
  const what = type === DEFAULT_SOS_TYPE ? "I need help" : `I need help (${sosTypeLabel(type).toLowerCase()})`;
  return `SOS: ${what}. My location: ${mapsLink(lat, lng)}`;
}

/** An sms: link with the body pre-filled; the rider picks who to send it to. */
export function sosSmsHref(lat: number, lng: number, type?: string): string {
  return `sms:?&body=${encodeURIComponent(sosSmsBody(lat, lng, type))}`;
}

/** "350 m" / "4.2 km" / "38 km" from one point to another. */
export function distanceLabel(from: { lat: number; lng: number }, to: { lat: number; lng: number }): string {
  const km = haversineKm(from, to);
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** "27.50512, 92.10398": what to read out to the 112 operator (5 decimals is about 1 m). */
export function coordsText(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

/** "accurate to 8 m" / "rough, within about 1.2 km"; null when the phone gives no accuracy. */
export function accuracyText(accuracyM: number | null | undefined): string | null {
  if (accuracyM == null || !Number.isFinite(accuracyM) || accuracyM < 0) return null;
  if (accuracyM <= SOS_ROUGH_FIX_M) return `accurate to ${Math.max(1, Math.round(accuracyM))} m`;
  const within = accuracyM < 1000 ? `${Math.round(accuracyM / 100) * 100} m` : `${(Math.round(accuracyM / 100) / 10).toString()} km`;
  return `rough, within about ${within}`;
}

export type LocateError = GeoError;

export interface SosFix {
  lat: number;
  lng: number;
  /** Metres, as the phone reports it (68% radius). */
  accuracy: number;
}

/** A fix this close is a GPS fix: good enough to send at once. */
export const SOS_GOOD_FIX_M = 100;
/** Past this, responders are told the location is rough. */
export const SOS_ROUGH_FIX_M = 500;
/** How long to wait for a GPS fix before sending the best one so far. */
const SOS_SETTLE_MS = 10_000;
/** With no fix at all by now, give up so the rider can call or text instead. */
const SOS_GIVE_UP_MS = 20_000;

const accOf = (f: SosFix) => (Number.isFinite(f.accuracy) && f.accuracy >= 0 ? f.accuracy : Infinity);

/** The more accurate of two fixes (a missing or non-finite accuracy counts as worst). */
export function betterFix(a: SosFix | null, b: SosFix): SosFix {
  if (!a) return b;
  return accOf(b) < accOf(a) ? b : a;
}

/**
 * Whether a live SOS should move to a new fix: when it's at least twice as
 * accurate, or when the rider has clearly moved (more than 200 m, on a good fix).
 */
export function shouldMoveSos(sent: SosFix, next: SosFix): boolean {
  const nextAcc = accOf(next);
  if (nextAcc === Infinity) return false;
  if (nextAcc * 2 <= accOf(sent)) return true;
  return nextAcc <= SOS_GOOD_FIX_M && haversineKm(sent, next) * 1000 > 200;
}

/** "Rough location, within about 2 km…" for responders, or null when it's good enough to ride to. */
export function roughLocationNote(accuracyM: number | null | undefined): string | null {
  if (accuracyM == null || !Number.isFinite(accuracyM) || accuracyM <= SOS_ROUGH_FIX_M) return null;
  const within = accuracyM < 1000 ? `${Math.round(accuracyM / 100) * 100} m` : `${Math.round(accuracyM / 1000)} km`;
  return `Rough location, within about ${within}. Chat with the rider to find them.`;
}

type Watch = typeof watchPosition;

/**
 * The rider's position for an SOS. A single quick reading is often a cell-tower
 * or cached position, kilometres off, so this follows the GPS: it returns as
 * soon as a fix is within 100 m, or the best fix after 10 seconds, so an SOS is
 * never held up for long. Rejects with a `LocateError` only when there is no
 * fix at all.
 */
export function locateForSos(watch: Watch = watchPosition): Promise<SosFix> {
  return new Promise((resolve, reject) => {
    let best: SosFix | null = null;
    let done = false;
    let stop: (() => void) | null = null;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = (fix: SosFix | null, err?: LocateError) => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      stop?.();
      if (fix) resolve(fix);
      else reject(err ?? "timeout");
    };
    stop = watch(
      (f) => {
        best = betterFix(best, { lat: f.lat, lng: f.lng, accuracy: f.accuracy });
        if (accOf(best) <= SOS_GOOD_FIX_M) finish(best);
      },
      (err) => {
        // Blocked or switched off won't fix itself; a timeout might, so keep waiting.
        if (err === "denied" || err === "off" || err === "unsupported") finish(best, err);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: SOS_GIVE_UP_MS },
    );
    // The watch may have finished synchronously, before `stop` was assigned.
    if (done) {
      stop();
      return;
    }
    timers.push(setTimeout(() => { if (best) finish(best); }, SOS_SETTLE_MS));
    timers.push(setTimeout(() => finish(best, "timeout"), SOS_GIVE_UP_MS));
  });
}

export const LOCATE_ERROR_TEXT: Record<LocateError, string> = {
  denied: "Location is blocked for Ridgeloom. Allow it in your phone or browser settings, or call 112.",
  off: "Location is turned off on your phone. Turn it on and try again, or call 112.",
  unavailable: "Your phone couldn't find your location. Step into the open and try again, or call 112.",
  timeout: "Finding your location took too long. Try again, or call 112.",
  unsupported: "This browser can't share your location. Call 112.",
};
