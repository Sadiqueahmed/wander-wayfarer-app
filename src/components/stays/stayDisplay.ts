/**
 * Shared display bits for stays (P5.2): the kind-of-stay icon and the honest
 * amenity list, used by StayCard and the listing page.
 */
import { Bike, Flame, Home, ShowerHead, Signal, SignalLow, Sprout, Tent, TreePine, Warehouse, Waves } from "lucide-react";
import type { ListingFeature } from "@/components/design";
import { cn } from "@/lib/utils";
import { STAY_TYPES, type Stay, type StayType } from "@/types/stay";

const STAY_TYPE_ICONS: Record<StayType, React.ElementType> = {
  homestay: Home,
  bamboo_hut: Warehouse,
  treehouse: TreePine,
  cottage: Home,
  floating_hut: Waves,
  eco_camp: Tent,
  farmstay: Sprout,
};

export function stayIcon(s: Pick<Stay, "stay_type" | "listing_type">): React.ElementType {
  if (s.stay_type && s.stay_type in STAY_TYPES) return STAY_TYPE_ICONS[s.stay_type as StayType];
  return s.listing_type === "camp" ? Tent : Home;
}

type AmenityStay = Pick<Stay, "has_bike_parking" | "has_hot_water" | "has_fireplace">;

const AMENITIES = (s: AmenityStay) =>
  [
    { icon: Bike, label: "Bike parking", value: s.has_bike_parking },
    { icon: ShowerHead, label: "Hot water", value: s.has_hot_water },
    { icon: Flame, label: "Fireplace", value: s.has_fireplace },
  ] as const;

/** Amenities nobody has reported yet (null): shown as "ask the host", never as missing. */
export function unreportedAmenities(s: AmenityStay): string[] {
  return AMENITIES(s)
    .filter((a) => a.value == null)
    .map((a) => a.label);
}

/** The honest amenity picture: only what was reported (there or not there); signal only when someone reported it. */
export function amenityFeatures(s: AmenityStay): ListingFeature[] {
  return AMENITIES(s)
    .filter((a) => a.value != null)
    .map(({ icon, label, value }) => ({ icon, label, available: value === true }));
}

export function stayFeatures(s: Stay): ListingFeature[] {
  const features = amenityFeatures(s);
  if (s.network_reliability === "good") features.push({ icon: Signal, label: "Good signal" });
  else if (s.network_reliability === "patchy") features.push({ icon: SignalLow, label: "Patchy signal" });
  else if (s.network_reliability === "none") features.push({ icon: Signal, label: "Signal", available: false });
  return features;
}

/** Call / WhatsApp on cards: 40 px on phones (docs/sizing.md), compact from sm up. */
export const contactClass =
  "inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium transition-opacity hover:opacity-90 desk:h-8 desk:min-w-0 sm:text-xs";

/** A filter chip on /stays and in its Filters sheet (P5.8). */
export const chipClass = (active: boolean) =>
  cn(
    "inline-flex h-10 desk:h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors disabled:opacity-40",
    active ? "border-secondary bg-secondary text-secondary-foreground" : "border-border bg-card text-foreground hover:border-foreground/30",
  );
