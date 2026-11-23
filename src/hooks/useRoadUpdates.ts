/**
 * Road updates (Community redesign slice c): "Still true / Changed" votes.
 * Votes load per road update card, so plain posts never ask for them.
 * The database stamps the time and the voter (20261205120000_road_updates.sql).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { freshRoadFilter, roadCutoff, type RoadVote } from "@/lib/community/roadUpdates";

export const roadVoteKeys = { post: (postId: string) => ["road-votes", postId] as const };

export function useRoadVotes(postId: string, enabled = true) {
  return useQuery({
    queryKey: roadVoteKeys.post(postId),
    enabled,
    queryFn: async (): Promise<RoadVote[]> => {
      const { data, error } = await supabase
        .from("road_update_votes")
        .select("user_id, vote, created_at")
        .eq("post_id", postId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });
}

/**
 * The `or` filter that keeps stale road updates out of a feed (R1.6): road
 * updates posted, or confirmed "Still true", in the last 24 hours stay.
 * If the votes can't be read, only the post's own age counts.
 */
export async function freshRoadFeedFilter(now: Date = new Date()): Promise<string> {
  const cutoff = roadCutoff(now);
  const { data } = await supabase
    .from("road_update_votes")
    .select("post_id")
    .eq("vote", "still_true")
    .gte("created_at", cutoff);
  return freshRoadFilter(cutoff, (data ?? []).map((v) => v.post_id));
}

type Vote = "still_true" | "changed";

/** Vote, change your vote, or take it back (next = null). */
export function useRoadVote(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, current, next }: { userId: string; current: Vote | null; next: Vote | null }) => {
      const mine = () => supabase.from("road_update_votes");
      const { error } =
        next === null
          ? await mine().delete().eq("post_id", postId).eq("user_id", userId)
          : current === null
            ? await mine().insert({ post_id: postId, vote: next })
            : await mine().update({ vote: next }).eq("post_id", postId).eq("user_id", userId);
      if (error) throw new Error("Couldn't save that. Please try again.");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: roadVoteKeys.post(postId) }),
  });
}
