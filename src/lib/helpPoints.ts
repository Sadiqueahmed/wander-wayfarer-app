/**
 * Help points (P7.3): mechanics, puncture shops, towing, fuel, ATMs and
 * hospitals that riders add. The rules mirror guard_help_point() and
 * guard_help_point_phone() in supabase/migrations/20261116120000_help_points.sql.
 */
import type { Tables } from "@/integrations/supabase/types";
import { haversineKm } from "@/lib/geo/corridor";
import type { OsmHelpKind, OsmPlace } from "@/lib/osm";

export type HelpPoint = Tables<"help_points">;

/** Mirrors the help_points.kind check. */
export const HELP_KINDS = [
  { value: "mechanic", label: "Mechanic", plural: "mechanics" },
  { value: "puncture", label: "Puncture repair", plural: "puncture shops" },
  { value: "towing", label: "Towing", plural: "towing services" },
  { value: "fuel", label: "Fuel", plural: "fuel stations" },
  { value: "atm", label: "ATM", plural: "ATMs" },
  { value: "hospital", label: "Hospital or clinic", plural: "hospitals and clinics" },
] as const satisfies readonly { value: string; label: string; plural: string }[];

export type HelpKind = (typeof HELP_KINDS)[number]["value"];

export const SERVES = [
  { value: "bike", label: "Bikes" },
  { value: "car", label: "Cars" },
  { value: "both", label: "Bikes and cars" },
] as const;

export type Serves = (typeof SERVES)[number]["value"];

export function helpKind(kind: string) {
  return HELP_KINDS.find((k) => k.value === kind) ?? { value: kind, label: "Help point", plural: "help points" };
}

export function servesLabel(serves: string | null | undefined): string | null {
  return SERVES.find((s) => s.value === serves)?.label ?? null;
}

/** Confirmations from other riders that verify a help point (refresh_help_point_confirmations). */
export const HELP_CONFIRMATIONS_TO_VERIFY = 3;

export const HELP_NAME_MAX = 80;
export const HELP_NOTES_MAX = 300;

/** Same check as the database: digits, spaces and dashes, an optional +, 10 to 13 digits. */
export function isValidPhone(text: string): boolean {
  const t = text.trim();
  const digits = t.replace(/\D/g, "");
  return /^\+?[0-9][0-9 -]*$/.test(t) && digits.length >= 10 && digits.length <= 13;
}

/** A tel: link that keeps a leading + and drops spaces and dashes. */
export function telHref(phone: string): string {
  return `tel:${phone.trim().replace(/[^\d+]/g, "")}`;
}

type Here = { lat: number; lng: number };

export function kmTo(here: Here, p: Pick<HelpPoint, "lat" | "lng">): number {
  return haversineKm(here, { lat: p.lat, lng: p.lng });
}

/**
 * Nearest first when we know where the rider is. Otherwise verified first,
 * then newest, so the most trustworthy points lead.
 */
export function sortHelpPoints<T extends Pick<HelpPoint, "lat" | "lng" | "verification" | "created_at">>(
  points: readonly T[],
  here: Here | null,
): T[] {
  if (here) return [...points].sort((a, b) => kmTo(here, a) - kmTo(here, b));
  return [...points].sort(
    (a, b) =>
      Number(b.verification === "verified") - Number(a.verification === "verified") ||
      Date.parse(b.created_at) - Date.parse(a.created_at),
  );
}

/** A rider-facing message for an error from adding a help point. */
export function addHelpPointErrorMessage(error: { code?: string; message?: string; hint?: string } | null | undefined): {
  message: string;
  /** id of the help point already listed, when the new one is a duplicate. */
  existingId?: string;
} {
  if (!error) return { message: "Something went wrong. Please try again." };
  if (error.code === "23505" && error.hint) return { message: "This help point is already listed.", existingId: error.hint };
  if (error.code === "22023" || error.code === "54000") return { message: error.message ?? "Please check the details." };
  if (error.code === "42501") return { message: "Please sign in again to add a help point." };
  return { message: "Couldn't add the help point. Please try again." };
}

/** OSM hospitals, clinics and repair shops shown among help points (P7.4b). */
export type OsmHelpPlace = OsmPlace & { kind: OsmHelpKind };

const isOsmHelp = (o: OsmPlace): o is OsmHelpPlace => o.kind === "hospital" || o.kind === "mechanic" || o.kind === "puncture";

/** An OSM place this close to a rider-added point of the same kind is the same place. */
export const OSM_SAME_PLACE_KM = 0.15;

export type HelpListItem =
  | { source: "rider"; key: string; point: HelpPoint }
  | { source: "osm"; key: string; place: OsmHelpPlace };

/**
 * Rider-added points of a kind (or all), plus OSM hospitals and repair shops
 * that riders haven't already added. With a location everything is sorted by
 * distance; without one, OSM places aren't known, so riders' sort applies.
 */
export function helpList(
  riders: readonly HelpPoint[],
  osm: readonly OsmPlace[],
  here: Here | null,
  kind: HelpKind | "all" = "all",
): HelpListItem[] {
  const mine = riders.filter((p) => kind === "all" || p.kind === kind);
  const fromOsm = osm
    .filter(isOsmHelp)
    .filter((o) => kind === "all" || o.kind === kind)
    .filter((o) => !riders.some((r) => r.kind === o.kind && haversineKm(r, o) < OSM_SAME_PLACE_KM));
  const items: HelpListItem[] = [
    ...sortHelpPoints(mine, here).map((point) => ({ source: "rider" as const, key: `hp:${point.id}`, point })),
    ...fromOsm.map((place) => ({ source: "osm" as const, key: `osm:${place.ref}`, place })),
  ];
  if (!here) return items;
  const at = (i: HelpListItem) => (i.source === "rider" ? i.point : i.place);
  return items.sort((a, b) => kmTo(here, at(a)) - kmTo(here, at(b)));
}

/** How many of each kind the list would show, for the filter chips. */
export function countHelpKinds(items: readonly HelpListItem[]): Record<string, number> {
  const c: Record<string, number> = {};
  for (const i of items) {
    const k = i.source === "rider" ? i.point.kind : i.place.kind;
    c[k] = (c[k] ?? 0) + 1;
  }
  return c;
}
