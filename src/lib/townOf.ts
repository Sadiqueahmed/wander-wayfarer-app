import { NE_STATES } from "@/types/stay";

const STATES = new Set(
  [...NE_STATES, "West Bengal", "Bihar", "Delhi", "New Delhi", "Bhutan", "Nepal", "India"].map((s) => s.toLowerCase()),
);
/** A part that is a street or a house, not a town: has a number or ends in Road, Path, Lane… */
const STREETY = /\d|\b(road|rd|path|lane|street|st|marg|bypass|highway|nh|chowk|colony|nagar|bylane|tiniali)\.?$/i;

/**
 * The town in a saved address, for short lines on cards:
 * "Arunodoi Path Ghoramara Road 17a, Guwahati, Assam 781001, India" → "Guwahati",
 * "Dirang, West Kameng, Arunachal Pradesh" → "Dirang". Falls back to the first part.
 */
export function townOf(location: string | null | undefined): string {
  const parts = (location ?? "")
    .split(",")
    .map((p) => p.replace(/\b\d{6}\b/g, "").trim())
    .filter((p) => p && !STATES.has(p.toLowerCase()));
  return parts.find((p) => !STREETY.test(p)) ?? parts[0] ?? (location ?? "").trim();
}

/** A name that is a street or a house ("Arunodoi Path Ghoramara Road 17a"), not a town. */
export function isStreety(name: string): boolean {
  return STREETY.test(name.trim());
}

/** A place that is a bed, not a town: "Namfang - Sangti Riverside Homestay", "Hotel Pemaling". */
const STAY_NAME = /\b(home ?stays?|hotels?|lodges?|resorts?|guest ?houses?|camps?|inns?|cottages?|hostels?|dak bungalow|circuit house|inspection bungalow)\b/i;

export function isStayName(name: string | null | undefined): boolean {
  return !!name && STAY_NAME.test(name);
}

/**
 * The stay a day ends at, when the rider's night halt in Plan is itself one
 * ("Guwahati to Namfang - Sangti Riverside Homestay" → the homestay); null for a town.
 */
export function stayAtHalt(legTitle: string | null | undefined): string | null {
  const parts = (legTitle ?? "").split(/\s+(?:to|→)\s+/i);
  const to = parts.length > 1 ? parts[parts.length - 1].trim() : "";
  return isStayName(to) ? to : null;
}
