/**
 * Places to see around a festival (P3.4): listed places within 100 km of the
 * venue, nearest first. Region-wide festivals (no single venue) and venues
 * without coordinates fall back to places in the same state.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { haversineKm } from "@/lib/geo/corridor";
import { parsePoint } from "@/lib/places";
import type { NearbyPlace } from "@/hooks/usePlace";
import type { NortheastEvent } from "@/types/event";

const NEARBY_KM = 100;
const LIMIT = 6;
/** Wider than this (as in the planner banner), the festival is celebrated across a region, not at a venue. */
export const REGIONAL_RADIUS_KM = 30;

export function useFestivalPlaces(event: NortheastEvent | null | undefined) {
  return useQuery({
    queryKey: ["festival", "places", event?.slug],
    enabled: !!event,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<{ places: NearbyPlace[]; near: boolean }> => {
      const e = event!;
      const { data, error } = await supabase.from("destinations").select("*").eq("state", e.state).order("name");
      if (error) throw error;
      const venue =
        e.latitude != null && e.longitude != null && e.match_radius_km <= REGIONAL_RADIUS_KM
          ? { lat: e.latitude, lng: e.longitude }
          : null;
      const all = (data ?? []).map(({ coordinates, ...rest }): NearbyPlace => {
        const lngLat = parsePoint(coordinates);
        return {
          ...rest,
          lngLat,
          distanceKm: venue && lngLat ? haversineKm(venue, { lng: lngLat[0], lat: lngLat[1] }) : null,
        };
      });
      if (venue) {
        const near = all
          .filter((p) => p.distanceKm != null && p.distanceKm <= NEARBY_KM)
          .sort((a, b) => a.distanceKm! - b.distanceKm!)
          .slice(0, LIMIT);
        if (near.length > 0) return { places: near, near: true };
      }
      // Verified places first, so the fallback list leads with checked ones.
      const sorted = [...all].sort((a, b) => Number(b.verification === "verified") - Number(a.verification === "verified"));
      return { places: sorted.slice(0, LIMIT).map((p) => ({ ...p, distanceKm: null })), near: false };
    },
  });
}
