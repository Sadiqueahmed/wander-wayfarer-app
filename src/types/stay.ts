import type { Tables, TablesInsert } from "@/integrations/supabase/types";

/** A stay row from `public.stays`, or a client-side demo entry (`is_demo`). */
export type Stay = Tables<"stays"> & { is_demo?: boolean };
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

export const NETWORK_LABELS = {
  none: "No signal",
  patchy: "Patchy signal",
  good: "Good signal",
  unknown: "Signal unknown",
} as const;
export type NetworkReliability = keyof typeof NETWORK_LABELS;

/** Biker Truth Badge filters. */
export type BadgeFilter = "bike_parking" | "hot_water" | "fireplace" | "network";
