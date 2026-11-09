import { useEffect } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";

export type AppNotification = Tables<"notifications">;

const PAGE = 20;
const rootKey = (userId: string | undefined) => ["notifications", userId] as const;

/** Keeps every notifications query fresh over realtime. Mount once (the header does). */
export function useNotificationsLive() {
  const { user } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: rootKey(user.id) }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, qc]);
}

/** How many unread notifications the signed-in user has (all of them, not just the latest page). */
export function useUnreadCount() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: [...rootKey(user?.id), "unread"],
    enabled: !!user,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user!.id)
        .eq("is_read", false);
      if (error) throw error;
      return count ?? 0;
    },
  });
  return query.data ?? 0;
}

/** The latest few, for the header bell. */
export function useLatestNotifications(limit = 8) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...rootKey(user?.id), "latest", limit],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Every notification, newest first, 20 at a time. `unreadOnly` narrows to unread. */
export function useNotificationFeed(unreadOnly = false) {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: [...rootKey(user?.id), "feed", unreadOnly],
    enabled: !!user,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let q = supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(pageParam * PAGE, pageParam * PAGE + PAGE - 1);
      if (unreadOnly) q = q.eq("is_read", false);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length : undefined),
    // A new notification shifts the pages by one; drop the repeat rather than show it twice.
    select: (data) => {
      const seen = new Set<string>();
      return data.pages.flat().filter((n) => (seen.has(n.id) ? false : (seen.add(n.id), true)));
    },
  });
}

/** Mark one read, mark all read, delete one. */
export function useNotificationActions() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: rootKey(user?.id) });

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").update({ is_read: true }).eq("id", id).eq("is_read", false);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", user!.id)
        .eq("is_read", false);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  return { markRead, markAllRead, remove };
}
