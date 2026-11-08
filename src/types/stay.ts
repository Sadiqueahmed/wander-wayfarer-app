import type { Tables, TablesInsert } from "@/integrations/supabase/types";

/** A stay row from `public.stays`. */
export type Stay = Tables<"stays">;
export type StayInsert = TablesInsert<"stays">;

export const NE_STATES = [
  "Arunachal Pradesh",
  "Assam",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Sikkim",
  "Tripura",
] as const;
export type NEState = (typeof NE_STATES)[number];

/** Every kind of local listing (P5.1). All live in `public.stays`. */
export const LISTING_TYPES = {
  homestay: "Homestay",
  camp: "Campsite",
  guesthouse: "Guesthouse",
  vehicle_rental: "Bike & car rental",
  guide: "Local guide",
  experience: "Experience",
} as const;
export type ListingType = keyof typeof LISTING_TYPES;

/** The listing types you can sleep at: what the stays list, map and night halts show. */
export const STAY_LISTING_TYPES = ["homestay", "camp", "guesthouse"] as const satisfies readonly ListingType[];

export const isStayListing = (t: string): boolean => (STAY_LISTING_TYPES as readonly string[]).includes(t);

/** The kind of stay (stays only). */
export const STAY_TYPES = {
  homestay: "Family Homestay",
  bamboo_hut: "Bamboo Hut",
  treehouse: "Treehouse",
  cottage: "Cottage",
  floating_hut: "Floating Hut",
  eco_camp: "Eco Camp",
  farmstay: "Farmstay",
} as const;
export type StayType = keyof typeof STAY_TYPES;

/** "Bamboo Hut", or the listing type ("Guesthouse") when there's no kind of stay. */
export function stayLabel(s: { stay_type: string | null; listing_type?: string | null }): string {
  if (s.stay_type && s.stay_type in STAY_TYPES) return STAY_TYPES[s.stay_type as StayType];
  if (s.listing_type && s.listing_type in LISTING_TYPES) return LISTING_TYPES[s.listing_type as ListingType];
  return "Stay";
}

/** The listing type a submitted kind of stay belongs to. */
export const listingTypeForStay = (t: StayType): ListingType => (t === "eco_camp" ? "camp" : "homestay");

export const NETWORK_LABELS = {
  none: "No signal",
  patchy: "Patchy signal",
  good: "Good signal",
  unknown: "Signal unknown",
} as const;
export type NetworkReliability = keyof typeof NETWORK_LABELS;

/** Biker Truth Badge filters. */
export type BadgeFilter = "bike_parking" | "hot_water" | "fireplace" | "network";
