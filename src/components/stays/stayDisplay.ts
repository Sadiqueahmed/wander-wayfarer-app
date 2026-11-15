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

/** The honest amenity picture: what's there, what isn't, and signal only when someone reported it. */
export function stayFeatures(s: Stay): ListingFeature[] {
  const features: ListingFeature[] = [
    { icon: Bike, label: "Bike parking", available: s.has_bike_parking },
    { icon: ShowerHead, label: "Hot water", available: s.has_hot_water },
    { icon: Flame, label: "Fireplace", available: s.has_fireplace },
  ];
  if (s.network_reliability === "good") features.push({ icon: Signal, label: "Good signal" });
  else if (s.network_reliability === "patchy") features.push({ icon: SignalLow, label: "Patchy signal" });
  else if (s.network_reliability === "none") features.push({ icon: Signal, label: "Signal", available: false });
  return features;
}

export const contactClass =
  "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-opacity hover:opacity-90";

/** A filter chip on /stays and in its Filters sheet (P5.8). */
export const chipClass = (active: boolean) =>
  cn(
    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors disabled:opacity-40",
    active ? "border-secondary bg-secondary text-secondary-foreground" : "border-border bg-card text-foreground hover:border-foreground/30",
  );
