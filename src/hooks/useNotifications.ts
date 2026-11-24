import { useEffect } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { NOTIFICATION_ID_PARAM } from "@/lib/notifications";
import { createCatchUpTracker } from "@/lib/realtimeCatchUp";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AppNotification = Tables<"notifications">;

const PAGE = 20;
const rootKey = (userId: string | undefined) => ["notifications", userId] as const;

/**
 * Keeps every notifications query fresh. Mount once (the header does).
 *  - Live: any change to my notifications refetches them.
 *  - Catch-up: after live updates drop and come back (phone asleep, weak
 *    signal), refetch once; events from the gap never arrive.
 *  - Back in front: refetch when the tab or app returns to the screen, so the
 *    bell is right even if the socket never noticed it was cut.
 */
export function useNotificationsLive() {
  const { user } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    if (!user) return;
    const refresh = () => qc.invalidateQueries({ queryKey: rootKey(user.id) });
    const liveness = createCatchUpTracker();
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        refresh,
      )
      .subscribe((status) => {
        if (liveness.onStatus(status)) refresh();
      });
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [user, qc]);
}

/**
 * A push tap opens its page with `?nid=<notification id>`: mark that one read,
 * then drop the parameter from the address. Mount once, inside the router.
 */
export function useMarkReadFromPushLink() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const nid = new URLSearchParams(location.search).get(NOTIFICATION_ID_PARAM);
  const userId = user?.id;
  useEffect(() => {
    // A cold start from a push lands before the session is restored: wait for it.
    if (!nid || loading) return;
    const rest = new URLSearchParams(location.search);
    rest.delete(NOTIFICATION_ID_PARAM);
    const search = rest.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : "", hash: location.hash }, { replace: true, state: location.state });
    // Signed out, or not an id: nothing to mark (RLS keeps it to my own rows anyway).
    if (!userId || !UUID.test(nid)) return;
    void supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", nid)
      .eq("user_id", userId)
      .eq("is_read", false)
      .then(({ error }) => {
        if (error) console.warn("[notifications] mark read from push failed:", error.message);
        else qc.invalidateQueries({ queryKey: rootKey(userId) });
      });
    // Once per id: the address change re-renders without it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nid, userId, loading]);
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
