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

export type MyClub = Pick<ClubRow, "id" | "name" | "cover_image_url" | "city" | "member_count">;

/** The clubs a signed-in rider belongs to (approved memberships), for the Community side column. */
export function useMyClubs(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["clubs", "mine", userId ?? ""],
    enabled: !!userId,
    queryFn: async (): Promise<MyClub[]> => {
      const { data, error } = await supabase
        .from("community_members")
        .select("club:communities(id, name, cover_image_url, city, member_count)")
        .eq("user_id", userId!)
        .eq("status", "approved")
        .limit(20);
      if (error) throw error;
      return (data ?? [])
        .map((r) => (r as unknown as { club: MyClub | null }).club)
        .filter((c): c is MyClub => !!c)
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    staleTime: 2 * 60_000,
  });
}
