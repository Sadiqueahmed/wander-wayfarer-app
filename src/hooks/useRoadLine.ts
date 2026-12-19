/**
 * R1.48: the road to draw for a ride's route (see src/lib/roadLine.ts).
 * Returns the stored line until the detailed road is planned and checked,
 * and whenever it can't be (no signal and never seen, or a different route).
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { planRoadLine } from "@/lib/routeRepair";
import { drawableRoad, readRoad, routeKey, sameRoute, saveRoad, waypointChunks } from "@/lib/roadLine";
import { isMapboxConfigured } from "@/config/mapbox";
import type { LatLng } from "@/types";

export function useRoadLine(stored: LatLng[]): LatLng[] {
  const key = useMemo(() => (stored.length >= 2 ? routeKey(stored) : ""), [stored]);
  const query = useQuery({
    queryKey: ["road-line", key],
    enabled: Boolean(key) && isMapboxConfigured,
    staleTime: Infinity,
    gcTime: 60 * 60_000,
    retry: 1,
    // Seen before on this phone: draw it straight away, even with no signal.
    initialData: () => (key ? readRoad(key) ?? undefined : undefined),
    queryFn: async (): Promise<LatLng[] | null> => {
      const parts: LatLng[][] = [];
      for (const chunk of waypointChunks(stored)) {
        const road = await planRoadLine(chunk);
        if (!road?.coordinates) throw new Error("No road for this route right now.");
        parts.push(road.coordinates.map(({ lat, lng }) => ({ lat, lng })));
      }
      const road = drawableRoad(parts);
      // A different way (the lead rode off the line, a road Mapbox avoids): keep the stored line.
      if (!sameRoute(road, stored)) return null;
      saveRoad(key, road);
      return road;
    },
  });
  return query.data ?? stored;
}
