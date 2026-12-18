import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cafeKeys } from "@/hooks/useCafe";
import { useExplorePlaces } from "@/hooks/useExplorePlaces";
import { homeCafes, MIN_HOME_CAFES, type CafeDetails } from "@/lib/cafes";
import { lastKnownFix } from "@/lib/native/geo";

/**
 * The Home "Cafe rides" row (R1.45c). Cafes come from the Explore list (already
 * cached); their details are fetched only once there are enough cafes to show.
 */
export function useHomeCafes() {
  const { data: places = [], isLoading: placesLoading } = useExplorePlaces();
  const cafes = useMemo(() => places.filter((p) => p.category === "cafe"), [places]);
  const ids = useMemo(() => cafes.map((c) => c.id).sort(), [cafes]);
  const enough = ids.length >= MIN_HOME_CAFES;

  const { data: details = [], isLoading: detailsLoading } = useQuery({
    queryKey: cafeKeys.home(ids),
    enabled: enough,
    queryFn: async (): Promise<CafeDetails[]> => {
      const { data, error } = await supabase.from("cafe_details").select("*").in("destination_id", ids);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 10 * 60_000,
  });

  const picked = useMemo(() => {
    if (!enough) return [];
    const fix = lastKnownFix();
    const list = homeCafes(cafes, details, new Date(), fix ? { lat: fix.lat, lng: fix.lng } : null);
    return list.length >= MIN_HOME_CAFES ? list : [];
  }, [enough, cafes, details]);

  return { cafes: picked, isLoading: placesLoading || (enough && detailsLoading) };
}
