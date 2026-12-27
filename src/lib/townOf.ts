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
