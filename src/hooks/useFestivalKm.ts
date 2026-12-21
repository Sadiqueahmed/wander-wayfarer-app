import { useQuery } from "@tanstack/react-query";
import { getDirections } from "@/lib/mapbox/directions";
import { isOnline } from "@/lib/native/network";
import { kmKey, readFestivalKm, saveFestivalKm, type StartCity } from "@/lib/events/ridePlan";
import type { NortheastEvent } from "@/types/event";

/**
 * Road km from a start city to a festival (Festivals F1), from the route
 * engine. Roads don't move, so once the phone has the number it keeps it and
 * never asks again. Null while unknown (no coordinates, offline the first
 * time, or no route): the plan then hides rather than guess.
 */
export function useFestivalKm(e: Pick<NortheastEvent, "id" | "latitude" | "longitude"> | null, from: StartCity) {
  const key = e ? kmKey(from, e) : "";
  return useQuery({
    queryKey: ["festival-km", key],
    enabled: !!e && e.latitude != null && e.longitude != null,
    networkMode: "always",
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<number | null> => {
      const saved = readFestivalKm(key);
      if (saved != null || !isOnline()) return saved;
      const route = await getDirections(
        [
          [from.lng, from.lat],
          [e!.longitude!, e!.latitude!],
        ],
        { overview: "simplified" },
      );
      if (!route || !(route.distance > 0)) return null;
      const km = Math.round(route.distance);
      saveFestivalKm(key, km);
      return km;
    },
  });
}
