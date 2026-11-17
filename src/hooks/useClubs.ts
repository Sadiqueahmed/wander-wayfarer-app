import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ClubRow } from "@/lib/community/tabs";

const CLUB_COLUMNS = "id, name, category, community_type, city, description, cover_image_url, member_count, is_private";

/** Clubs and groups (`communities`) for the Community → Clubs tab, biggest first. */
export function useClubs() {
  return useQuery({
    queryKey: ["clubs"],
    queryFn: async (): Promise<ClubRow[]> => {
      const { data, error } = await supabase
        .from("communities")
        .select(CLUB_COLUMNS)
        .order("member_count", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      return (data ?? []) as ClubRow[];
    },
  });
}
