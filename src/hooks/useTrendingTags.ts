import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Aggregates hashtags from the most recent 200 community posts (last 7 days).
 */
export function useTrendingTags(limit = 8) {
  return useQuery({
    queryKey: ["trending-tags", limit],
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { data } = await (supabase as any)
        .from("community_posts")
        .select("tags")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(200);

      const counts = new Map<string, number>();
      for (const row of data || []) {
        for (const t of (row.tags || []) as string[]) {
          if (!t) continue;
          if (["cost-sharing", "trip-invite", "poll"].includes(t)) continue;
          counts.set(t, (counts.get(t) || 0) + 1);
        }
      }
      return [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([tag, count]) => ({ tag, count }));
    },
    staleTime: 5 * 60_000,
  });
}