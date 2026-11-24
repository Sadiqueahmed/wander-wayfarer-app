import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { readFriendship, type RiderHit } from "@/lib/community/riderSearch";

/**
 * R1.13: riders whose name matches `term` (already trimmed, 2+ characters),
 * from `search_riders`. Blocked, hidden and suspended riders never come back;
 * the database caps it at 20 results and 300 searches a day.
 */
export function useRiderSearch(term: string | null, signedIn: boolean) {
  return useQuery({
    queryKey: ["rider-search", term ?? ""],
    enabled: !!term && signedIn,
    staleTime: 30_000,
    retry: false,
    queryFn: async (): Promise<RiderHit[]> => {
      const { data, error } = await supabase.rpc("search_riders", { q: term! });
      if (error) throw error;
      return (data ?? []).map((r) => ({ ...r, friendship: readFriendship(r.friendship) }));
    },
  });
}
