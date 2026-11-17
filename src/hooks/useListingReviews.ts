/**
 * useListingReviews (P5.6): a listing's reviews, the visitor's own review,
 * and the host's reply. The database decides who may review (can_review_listing).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { hostKeys } from "@/hooks/useHost";
import { stayKeys } from "@/hooks/useStays";

export type ListingReview = Pick<
  Tables<"listing_reviews">,
  "id" | "listing_id" | "user_id" | "rating" | "body" | "stay_confirmed" | "host_reply" | "host_replied_at" | "created_at" | "updated_at"
> & { author: { full_name: string | null; avatar_url: string | null } | null };

export const reviewKeys = {
  listing: (id: string) => ["listing-reviews", id] as const,
};

const COLUMNS =
  "id, listing_id, user_id, rating, body, stay_confirmed, host_reply, host_replied_at, created_at, updated_at, author:profiles!listing_reviews_user_id_fkey(full_name, avatar_url)";

export function useListingReviews(listingId: string | undefined) {
  return useQuery({
    queryKey: reviewKeys.listing(listingId ?? ""),
    enabled: !!listingId,
    queryFn: async (): Promise<ListingReview[]> => {
      const { data, error } = await supabase
        .from("listing_reviews")
        .select(COLUMNS)
        .eq("listing_id", listingId!)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as ListingReview[];
    },
  });
}

/** Reviews change the listing's rating (kept by a trigger), so refresh the listing too. */
function useInvalidate(listingId: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: reviewKeys.listing(listingId) });
    qc.invalidateQueries({ queryKey: stayKeys.all });
    qc.invalidateQueries({ queryKey: hostKeys.all });
  };
}

export function useSaveListingReview(listingId: string) {
  const invalidate = useInvalidate(listingId);
  return useMutation({
    mutationFn: async ({ existingId, rating, body }: { existingId?: string; rating: number; body: string }) => {
      const text = body.trim() || null;
      const { error } = existingId
        ? await supabase.from("listing_reviews").update({ rating, body: text }).eq("id", existingId)
        : await supabase.from("listing_reviews").insert({ listing_id: listingId, rating, body: text });
      if (error?.code === "23505") throw new Error("You've already reviewed this listing. Edit your review instead.");
      if (error?.code === "42501") throw new Error("Only travellers who got in touch through Ridgeloom can review, once their stay date has come.");
      if (error) throw new Error("Couldn't save your review. Please try again.");
    },
    onSuccess: invalidate,
  });
}

export function useDeleteListingReview(listingId: string) {
  const invalidate = useInvalidate(listingId);
  return useMutation({
    mutationFn: async (reviewId: string) => {
      const { error, count } = await supabase.from("listing_reviews").delete({ count: "exact" }).eq("id", reviewId);
      if (error || count === 0) throw new Error("Couldn't delete the review.");
    },
    onSuccess: invalidate,
  });
}

/** The host's one public reply; an empty reply removes it. */
export function useReplyToReview(listingId: string) {
  const invalidate = useInvalidate(listingId);
  return useMutation({
    mutationFn: async ({ reviewId, reply }: { reviewId: string; reply: string }) => {
      const { error } = await supabase.rpc("reply_to_listing_review", { p_review: reviewId, p_reply: reply });
      if (error) throw new Error(error.message.startsWith("Keep") ? error.message : "Couldn't save your reply. Try again.");
    },
    onSuccess: invalidate,
  });
}
