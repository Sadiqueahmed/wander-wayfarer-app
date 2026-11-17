/**
 * Passport stamps (P8.2) for the signed-in user, from the trips /me already
 * loaded and the places list. Nothing new is stored.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useExplorePlaces } from "@/hooks/useExplorePlaces";
import { computeStamps, loadStateAt, type PassportTrip, type Stamps } from "@/lib/passport";

export function usePassport(trips: PassportTrip[]): { stamps: Stamps; isLoading: boolean } {
  const places = useExplorePlaces();
  const stateAt = useQuery({
    queryKey: ["ne-state-at"],
    queryFn: loadStateAt,
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: "always",
  });

  const stamps = useMemo(
    () => (stateAt.data ? computeStamps({ trips, places: places.data ?? [], stateAt: stateAt.data }) : {}),
    [trips, places.data, stateAt.data],
  );

  return { stamps, isLoading: stateAt.isLoading || places.isLoading };
}
