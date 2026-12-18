/**
 * Data for the place page (P3.2): the place by slug (or an old id link),
 * nearby places, and its reviews from place_reviews.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { haversineKm } from "@/lib/geo/corridor";
import { isUuid, parsePoint } from "@/lib/places";
import { fetchClosedCafeIds } from "@/hooks/useCafe";

export interface Place extends Omit<Tables<"destinations">, "coordinates"> {
  /** [lng, lat], or null when the place isn't on the map yet. */
  lngLat: [number, number] | null;
}

export interface NearbyPlace extends Place {
  /** Straight-line distance from the current place, when both are on the map. */
  distanceKm: number | null;
}

export interface PlaceReview {
  id: string;
  rating: number;
  body: string | null;
  visited_on: string | null;
  created_at: string;
  updated_at: string;
  user_id: string;
  author: { full_name: string | null; avatar_url: string | null } | null;
}

const toPlace = ({ coordinates, ...rest }: Tables<"destinations">): Place => ({
  ...rest,
  lngLat: parsePoint(coordinates),
});

/** `null` means no place has that slug or id. */
export function usePlace(slugOrId: string | undefined) {
  return useQuery({
    queryKey: ["place", slugOrId],
    enabled: !!slugOrId,
    queryFn: async (): Promise<Place | null> => {
      const query = supabase.from("destinations").select("*");
      const { data, error } = await (isUuid(slugOrId) ? query.eq("id", slugOrId!) : query.eq("slug", slugOrId!)).maybeSingle();
      if (error) throw error;
      return data ? toPlace(data) : null;
    },
    staleTime: 10 * 60_000,
  });
}

const NEARBY_KM = 100;

/** Up to 6 places within 100 km, then other places in the same state for ones that aren't on the map. */
export function useNearbyPlaces(place: Place | null | undefined) {
  return useQuery({
    queryKey: ["place", "nearby", place?.id],
    enabled: !!place,
    queryFn: async (): Promise<{ nearby: NearbyPlace[]; sameState: Place[] }> => {
      const p = place!;
      const [nearbyRes, stateRes, closed] = await Promise.all([
        p.lngLat
          ? supabase.rpc("nearby_destinations", { _destination_id: p.id, _radius_km: NEARBY_KM })
          : Promise.resolve({ data: [] as Tables<"destinations">[], error: null }),
        p.state
          ? supabase.from("destinations").select("*").eq("state", p.state).neq("id", p.id).order("name").limit(12)
          : Promise.resolve({ data: [] as Tables<"destinations">[], error: null }),
        fetchClosedCafeIds(),
      ]);
      if (nearbyRes.error) throw nearbyRes.error;
      if (stateRes.error) throw stateRes.error;
      const here = p.lngLat;
      const nearby = (nearbyRes.data ?? []).filter((row) => !closed.has(row.id)).map((row): NearbyPlace => {
        const n = toPlace(row);
        const distanceKm =
          here && n.lngLat ? haversineKm({ lng: here[0], lat: here[1] }, { lng: n.lngLat[0], lat: n.lngLat[1] }) : null;
        return { ...n, distanceKm };
      });
      const shown = new Set(nearby.map((n) => n.id));
      const sameState = (stateRes.data ?? []).map(toPlace).filter((s) => !shown.has(s.id) && !closed.has(s.id)).slice(0, 4);
      return { nearby, sameState };
    },
    staleTime: 10 * 60_000,
  });
}

const REVIEW_COLUMNS =
  "id, rating, body, visited_on, created_at, updated_at, user_id, author:profiles!place_reviews_user_id_fkey(full_name, avatar_url)";

export function usePlaceReviews(destinationId: string | undefined) {
  return useQuery({
    queryKey: ["place", "reviews", destinationId],
    enabled: !!destinationId,
    queryFn: async (): Promise<PlaceReview[]> => {
      const { data, error } = await supabase
        .from("place_reviews")
        .select(REVIEW_COLUMNS)
        .eq("destination_id", destinationId!)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as PlaceReview[];
    },
  });
}

export interface ReviewInput {
  rating: number;
  body: string;
  /** "YYYY-MM" from a month picker, or "" when not given. */
  visitedMonth: string;
}

/** Adds or updates the signed-in user's one review of this place. */
export function useSaveReview(place: Place) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, input }: { userId: string; input: ReviewInput }) => {
      const body = input.body.trim();
      const { error } = await supabase.from("place_reviews").upsert(
        {
          destination_id: place.id,
          user_id: userId,
          rating: input.rating,
          body: body || null,
          visited_on: /^\d{4}-\d{2}$/.test(input.visitedMonth) ? `${input.visitedMonth}-01` : null,
        },
        { onConflict: "destination_id,user_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => invalidate(qc, place),
  });
}

export function useDeleteReview(place: Place) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (reviewId: string) => {
      const { error } = await supabase.from("place_reviews").delete().eq("id", reviewId);
      if (error) throw error;
    },
    onSuccess: () => invalidate(qc, place),
  });
}

/** Reviews change the place's rating (kept by a trigger), so refresh both. */
function invalidate(qc: ReturnType<typeof useQueryClient>, place: Place) {
  qc.invalidateQueries({ queryKey: ["place", "reviews", place.id] });
  qc.invalidateQueries({ queryKey: ["place", place.slug] });
  qc.invalidateQueries({ queryKey: ["place", place.id] });
}

/* ─── Community-added places (P3.3) ─────────────────────────────────────── */

/** Who added a community place: their display name, or null. */
export function useContributor(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["profile-name", userId],
    enabled: !!userId,
    staleTime: 30 * 60_000,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase.from("profiles").select("full_name").eq("user_id", userId!).maybeSingle();
      if (error) throw error;
      return data?.full_name?.trim() || null;
    },
  });
}

/** Whether the signed-in rider has confirmed this place. */
export function useMyConfirmation(placeId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ["place", "confirmed", placeId, userId],
    enabled: !!placeId && !!userId,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase
        .from("place_confirmations")
        .select("destination_id")
        .eq("destination_id", placeId!)
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
}

/** Confirm (or take back a confirmation of) a community-added place. */
export function useConfirmPlace(place: Place) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, confirm }: { userId: string; confirm: boolean }) => {
      const { error } = confirm
        ? await supabase.from("place_confirmations").insert({ destination_id: place.id, user_id: userId })
        : await supabase.from("place_confirmations").delete().eq("destination_id", place.id).eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["place", "confirmed", place.id] });
      qc.invalidateQueries({ queryKey: ["place", place.slug] });
      qc.invalidateQueries({ queryKey: ["place", place.id] });
      qc.invalidateQueries({ queryKey: ["explore", "places"] });
    },
  });
}
