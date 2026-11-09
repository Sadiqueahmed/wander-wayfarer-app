/**
 * SOS helpers (P7.1): emergency types, the official numbers, and the
 * no-data fallbacks (a call, or an SMS with the rider's location).
 * Pure functions only, so they can be tested and used offline.
 */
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

export type LocateError = "denied" | "unavailable" | "timeout" | "unsupported";

/** The rider's position, as accurate as the phone can give within 15 seconds. */
export function locateForSos(): Promise<{ lat: number; lng: number; accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject("unsupported" satisfies LocateError);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) =>
        reject(
          (err.code === err.PERMISSION_DENIED
            ? "denied"
            : err.code === err.TIMEOUT
              ? "timeout"
              : "unavailable") satisfies LocateError,
        ),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  });
}

export const LOCATE_ERROR_TEXT: Record<LocateError, string> = {
  denied: "Location is blocked for this site. Allow it in your browser settings, or call 112.",
  unavailable: "Your phone couldn't find your location. Step into the open and try again, or call 112.",
  timeout: "Finding your location took too long. Try again, or call 112.",
  unsupported: "This browser can't share your location. Call 112.",
};
