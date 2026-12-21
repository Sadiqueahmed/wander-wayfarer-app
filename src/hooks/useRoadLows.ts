import { useQuery } from "@tanstack/react-query";
import type { Road } from "@/data/roads";
import { isOnline } from "@/lib/native/network";
import { isFresh, lowsUrl, parseLows, readLows, saveLows, type SavedLows } from "@/lib/roadLows";

/**
 * Tonight's low at each stop of a road (Stays S2), with when it was fetched.
 * Fresh saved lows (under 3 h) skip the network; offline or on an error, the
 * last saved ones are returned. Null when there's nothing honest to show.
 */
export function useRoadLows(road: Road) {
  return useQuery({
    queryKey: ["road-lows", road.id],
    networkMode: "always",
    staleTime: 30 * 60_000,
    retry: false,
    queryFn: async (): Promise<SavedLows | null> => {
      const saved = readLows(road.id);
      if (isFresh(saved) || !isOnline()) return saved;
      try {
        const res = await fetch(lowsUrl(road.stops));
        if (!res.ok) return saved;
        const lows = parseLows(await res.json(), road.stops.length);
        if (lows.every((l) => l == null)) return saved;
        const next = { road: road.id, lows, savedAt: Date.now() };
        saveLows(next);
        return next;
      } catch {
        return saved;
      }
    },
  });
}
