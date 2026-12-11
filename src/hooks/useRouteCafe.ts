import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cafeKeys } from "@/hooks/useCafe";
import { useExplorePlaces } from "@/hooks/useExplorePlaces";
import { withinCorridor } from "@/lib/geo/corridor";
import {
  CAFE_HINT_RADIUS_KM,
  cafeHintTripKey,
  readCafeHintDismissed,
  routeCafeHint,
  writeCafeHintDismissed,
  type CafeDetails,
} from "@/lib/cafes";
import type { LatLng } from "@/types";

/**
 * The planner's "Cafe stop" hint (R1.45e): at most one open, rider-confirmed
 * cafe near the route. Cafe details are fetched only when a cafe is actually
 * near the line, so routes with no cafe make no extra request.
 */
export function useRouteCafe(line: LatLng[] | undefined, stops: LatLng[], tripId: string | null | undefined) {
  const { data: places = [] } = useExplorePlaces();
  const hasLine = !!line && line.length >= 2;

  const nearIds = useMemo(() => {
    if (!hasLine) return [];
    const cafes = places.filter((p) => p.category === "cafe");
    return withinCorridor(cafes, (p) => (p.lngLat ? { lng: p.lngLat[0], lat: p.lngLat[1] } : null), line!, CAFE_HINT_RADIUS_KM)
      .map((h) => h.item.id)
      .sort();
  }, [places, line, hasLine]);

  const { data: details = [] } = useQuery({
    queryKey: [...cafeKeys.all, "route", nearIds],
    enabled: nearIds.length > 0,
    queryFn: async (): Promise<CafeDetails[]> => {
      const { data, error } = await supabase.from("cafe_details").select("*").in("destination_id", nearIds);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 10 * 60_000,
  });

  const tripKey = cafeHintTripKey(tripId, stops);
  // Re-read when the trip changes; `hidden` holds ones hidden during this visit.
  const stored = useMemo(() => readCafeHintDismissed(tripKey), [tripKey]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());

  const hint = useMemo(() => {
    if (nearIds.length === 0) return null;
    const dismissed = new Set([...stored, ...hidden]);
    const near = places.filter((p) => nearIds.includes(p.id));
    return routeCafeHint(near, details, line, stops, dismissed);
  }, [nearIds, places, details, line, stops, stored, hidden]);

  const dismiss = useCallback(
    (cafeId: string) => {
      writeCafeHintDismissed(tripKey, cafeId);
      setHidden((prev) => new Set([...prev, cafeId]));
    },
    [tripKey],
  );

  return { hint, dismiss };
}
