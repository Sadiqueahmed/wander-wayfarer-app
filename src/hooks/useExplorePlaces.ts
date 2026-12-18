import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { parsePoint } from "@/lib/places";
import { fetchClosedCafeIds } from "@/hooks/useCafe";

type Row = Pick<
  Tables<"destinations">,
  | "id"
  | "slug"
  | "name"
  | "location"
  | "state"
  | "category"
  | "description"
  | "best_time"
  | "biker_friendly"
  | "is_featured"
  | "images"
  | "image_credits"
  | "coordinates"
  | "verification"
>;

export interface ExplorePlace extends Omit<Row, "coordinates"> {
  /** [lng, lat], or null when the place has no map location yet. */
  lngLat: [number, number] | null;
}

/** Every place on Explore (P3.1). The table is small (~50 rows), so filtering happens in the browser. */
export function useExplorePlaces() {
  return useQuery({
    queryKey: ["explore", "places"],
    queryFn: async (): Promise<ExplorePlace[]> => {
      const [{ data, error }, closed] = await Promise.all([
        supabase
          .from("destinations")
          .select("id, slug, name, location, state, category, description, best_time, biker_friendly, is_featured, images, image_credits, coordinates, verification")
          .order("is_featured", { ascending: false, nullsFirst: false })
          .order("name"),
        fetchClosedCafeIds(),
      ]);
      if (error) throw error;
      // Cafes closed for good (R1.45) leave every list.
      return (data ?? [])
        .filter((p) => !closed.has(p.id))
        .map(({ coordinates, ...rest }) => ({ ...rest, lngLat: parsePoint(coordinates) }));
    },
    staleTime: 30 * 60_000,
  });
}
