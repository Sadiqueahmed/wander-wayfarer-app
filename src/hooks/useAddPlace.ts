/**
 * Adds a community place (P3.3). The database fills in everything riders
 * don't set (status, slug, ratings) and enforces the checks; see
 * guard_community_place() in migration 20261107200000.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PlaceType } from "@/lib/places";

export interface NewPlace {
  name: string;
  category: PlaceType;
  state: string;
  /** District or nearest town. */
  area: string;
  description: string;
  /** e.g. "Oct-Mar", or "" when not given. */
  bestTime: string;
  bikerFriendly: boolean;
  lngLat: [number, number];
}

export function useAddPlace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, place }: { userId: string; place: NewPlace }): Promise<string> => {
      const [lng, lat] = place.lngLat;
      const area = place.area.trim();
      const { data, error } = await supabase
        .from("destinations")
        .insert({
          name: place.name.trim(),
          category: place.category,
          state: place.state,
          location: area ? `${area}, ${place.state}` : place.state,
          description: place.description.trim(),
          best_time: place.bestTime || null,
          biker_friendly: place.bikerFriendly,
          // PostgREST takes a Postgres point as "(lng,lat)".
          coordinates: `(${lng.toFixed(5)},${lat.toFixed(5)})`,
          added_by: userId,
        })
        .select("slug")
        .single();
      if (error) throw error;
      return data.slug;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["explore", "places"] });
    },
  });
}
