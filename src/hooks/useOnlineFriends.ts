import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface OnlineFriend {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  last_seen_at: string | null;
}

/**
 * Returns accepted friends seen in the last 5 minutes.
 */
export function useOnlineFriends() {
  return useQuery({
    queryKey: ["online-friends"],
    queryFn: async (): Promise<OnlineFriend[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data: friendRows } = await (supabase as any)
        .from("friend_requests")
        .select("sender_id, receiver_id")
        .eq("status", "accepted")
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`);

      const ids = (friendRows || [])
        .map((r: any) => (r.sender_id === user.id ? r.receiver_id : r.sender_id))
        .filter((id: string) => id && id !== user.id);
      if (!ids.length) return [];

      const fiveMinAgo = new Date(Date.now() - 5 * 60_000).toISOString();
      const { data } = await supabase
        .from("profiles")
        .select("user_id, full_name, avatar_url, last_seen_at")
        .in("user_id", ids)
        .gte("last_seen_at", fiveMinAgo)
        .order("last_seen_at", { ascending: false })
        .limit(20);

      return (data || []) as OnlineFriend[];
    },
    refetchInterval: 60_000,
  });
}