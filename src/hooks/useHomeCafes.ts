import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cafeKeys } from "@/hooks/useCafe";
import { useExplorePlaces } from "@/hooks/useExplorePlaces";
import { homeCafes, MIN_HOME_CAFES, type CafeDetails } from "@/lib/cafes";
import { lastKnownFix } from "@/lib/native/geo";

/**
 * Every cafe place with its details (shared by Home and /cafes). Cafes come
 * from the Explore list (already cached); details are one query for all of them.
 */
export function useCafeList({ enabled = true }: { enabled?: boolean } = {}) {
  const { data: places = [], isLoading: placesLoading, error } = useExplorePlaces();
  const cafes = useMemo(() => places.filter((p) => p.category === "cafe"), [places]);
  const ids = useMemo(() => cafes.map((c) => c.id).sort(), [cafes]);

  const { data: details = [], isLoading: detailsLoading } = useQuery({
    queryKey: cafeKeys.home(ids),
    enabled: enabled && ids.length > 0,
    queryFn: async (): Promise<CafeDetails[]> => {
      const { data, error } = await supabase.from("cafe_details").select("*").in("destination_id", ids);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 10 * 60_000,
  });

  return { cafes, details, error, isLoading: placesLoading || (enabled && ids.length > 0 && detailsLoading) };
}

/**
 * The Home "Cafe rides" row (R1.45c). Details are fetched only once there are
 * enough cafes to show.
 */
export function useHomeCafes() {
  const { data: places = [] } = useExplorePlaces();
  const enough = useMemo(() => places.filter((p) => p.category === "cafe").length >= MIN_HOME_CAFES, [places]);
  const { cafes, details, isLoading } = useCafeList({ enabled: enough });

  const picked = useMemo(() => {
    if (!enough) return [];
    const fix = lastKnownFix();
    const list = homeCafes(cafes, details, new Date(), fix ? { lat: fix.lat, lng: fix.lng } : null);
    return list.length >= MIN_HOME_CAFES ? list : [];
  }, [enough, cafes, details]);

  return { cafes: picked, isLoading };
}
