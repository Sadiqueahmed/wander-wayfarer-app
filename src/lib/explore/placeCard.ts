/** What the Explore map's place card shows, worked out once so it can be tested without a map. */
import { placeImage } from "@/data/placePhotos";
import { placePath, placeTypeLabel } from "@/lib/places";
import { planLink } from "@/lib/planner/prefill";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";

export interface PlaceCardInfo {
  image: ReturnType<typeof placeImage>;
  /** "Lake · Arunachal Pradesh". */
  meta: string;
  /** "Best Oct–May", or null when the place has no season. */
  season: string | null;
  community: boolean;
  /** The planner with this place as the destination, with its coordinates so no search is needed. */
  planHref: string;
  viewHref: string;
}

export function placeCardInfo(p: ExplorePlace): PlaceCardInfo {
  const season = p.best_time?.trim();
  return {
    image: placeImage(p),
    meta: [placeTypeLabel(p.category), p.state].filter(Boolean).join(" · "),
    // A cafe has opening hours, not a season (its card shows those instead).
    season: season && p.category !== "cafe" ? `Best ${season.replace(/\s*-\s*/g, "–")}` : null,
    community: p.verification === "community",
    planHref: planLink({ to: p.name, lng: p.lngLat?.[0], lat: p.lngLat?.[1] }),
    viewHref: placePath(p),
  };
}
