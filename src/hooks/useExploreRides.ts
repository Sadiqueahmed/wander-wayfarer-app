/**
 * Where Explore's ride times start and how long each ride is (Explore step 1).
 * From a hub town: the saved road times. From the rider: Mapbox road times
 * (saved on the phone a week); until they arrive, or with no signal, the
 * nearest town's times plus the hop to it.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import { hubBySlug } from "@/lib/cafes";
import { exploreOrigin, type RideOrigin } from "@/lib/explore/ride";
import { fetchRoadTimes, hubTable, nearestHubLead, rideLookup, savedTimes, spotKey } from "@/lib/explore/roadTimes";

/** `from`: a hub's slug the rider picked ("?from=shillong"), which wins over their location. */
export function useExploreRides(places: ExplorePlace[], fix: { lat: number; lng: number } | null, from: string | null = null) {
  const origin: RideOrigin = useMemo(() => {
    const hub = hubBySlug(from);
    return hub ? { lat: hub.lat, lng: hub.lng, name: hub.name } : exploreOrigin(fix, places);
  }, [from, fix, places]);
  const fromYou = origin.name === "you";
  const roadPlaces = useMemo(() => places.map((p) => ({ slug: p.slug, lngLat: p.lngLat })), [places]);

  const mine = useQuery({
    queryKey: ["explore", "road-times", fromYou ? spotKey(origin) : null, roadPlaces.length],
    enabled: fromYou && roadPlaces.length > 0,
    initialData: () => (fromYou ? (savedTimes(origin, roadPlaces) ?? undefined) : undefined),
    queryFn: ({ signal }) => fetchRoadTimes(origin, roadPlaces, signal),
    staleTime: Infinity,
    retry: 1,
  });

  const rideOf = useMemo(() => {
    if (!fromYou) return rideLookup(origin, hubTable(origin.name));
    if (mine.data) return rideLookup(origin, mine.data);
    const { table, lead } = nearestHubLead(origin);
    return rideLookup(origin, table, lead);
  }, [fromYou, origin, mine.data]);

  return { origin, rideOf };
}
