import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { parsePoint } from "@/lib/places";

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
      const { data, error } = await supabase
        .from("destinations")
        .select("id, slug, name, location, state, category, description, best_time, biker_friendly, is_featured, images, image_credits, coordinates, verification")
        .order("is_featured", { ascending: false, nullsFirst: false })
        .order("name");
      if (error) throw error;
      return (data ?? []).map(({ coordinates, ...rest }) => ({ ...rest, lngLat: parsePoint(coordinates) }));
    },
    staleTime: 30 * 60_000,
  });
}
