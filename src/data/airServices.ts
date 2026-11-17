/**
 * Getting there by air (P3.7): the Tawang helicopter. Information only; we
 * don't sell or book.
 *
 * Rules for editing:
 * - Copy only what the official page states. It publishes no fares, days,
 *   operator or baggage rules, so neither do we until someone confirms them
 *   by phone and we can name a source and a checked date.
 * - Any new number needs a source and a checked date.
 * - When you re-check the page, update `checkedOn` (and `sourceUpdated` if the
 *   page's own "Last Updated" changed).
 */
import type { GuideSource } from "@/data/stateGuides";
import type { LatLng } from "@/types";
import { haversineKm } from "@/lib/geo/corridor";

export interface AirRoute {
  from: string;
  to: string;
  /** Flight time as the official page gives it. */
  duration?: string;
}

export interface BookingDesk {
  place: string;
  /** E.164-ish, for tel: links. */
  phone?: string;
  /** Shown when there's no number, or next to it. */
  note?: string;
}

export interface AirService {
  id: string;
  title: string;
  state: string;
  routes: AirRoute[];
  desks: BookingDesk[];
  caveats: string[];
  source: GuideSource;
  /** The page's own "Last Updated" date, as printed there. */
  sourceUpdated: string;
  /** When we last read the page (YYYY-MM-DD). */
  checkedOn: string;
}

export const TAWANG_HELICOPTER: AirService = {
  id: "tawang-helicopter",
  title: "Helicopter to Tawang",
  state: "Arunachal Pradesh",
  routes: [
    { from: "Guwahati airport (LGBI)", to: "Tawang helipad", duration: "55–60 min" },
    { from: "Naharlagun helipad (Itanagar)", to: "Tawang helipad" },
  ],
  desks: [
    { place: "Guwahati", phone: "+91 9085738939" },
    { place: "Tawang", phone: "+91 9402217755", note: "or the Tourist Information Counter" },
    { place: "Naharlagun", note: "the passenger booking counter at the helipad" },
  ],
  caveats: [
    "It flies on designated days only, and strictly in clear weather.",
    "The official page lists no fares or flight days. Call a desk to ask and to book.",
  ],
  source: { label: "Tawang district: How to reach", url: "https://tawang.nic.in/tourism/how-to-reach/" },
  sourceUpdated: "27.08.2026",
  checkedOn: "2026-11-16",
};

/** Tawang town (the monastery). */
export const TAWANG_CENTRE: LatLng = { lat: 27.5856, lng: 91.8622 };

/**
 * A stop this close to Tawang town counts as a trip to Tawang. 22 km takes in
 * Zemithang (~19 km) and Jung Falls (~12 km) but not Sela Pass (~26 km), which
 * riders cross on the way and don't need a helicopter to reach.
 */
export const TAWANG_RADIUS_KM = 22;

/** Places in Tawang district: the place's location or name says Tawang. */
export function isTawangPlace(place: { name?: string | null; location?: string | null }): boolean {
  return /\btawang\b/i.test(`${place.name ?? ""} ${place.location ?? ""}`);
}

/** True when any stop of the trip (start, stops or destination) is in or near Tawang. */
export function tripReachesTawang(waypoints: ReadonlyArray<Partial<LatLng>>): boolean {
  return waypoints.some(
    (w) =>
      typeof w.lat === "number" &&
      typeof w.lng === "number" &&
      Number.isFinite(w.lat) &&
      Number.isFinite(w.lng) &&
      haversineKm({ lat: w.lat, lng: w.lng }, TAWANG_CENTRE) <= TAWANG_RADIUS_KM,
  );
}

/** "+91 9085738939" → "tel:+919085738939". */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
