import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { recordRealtime } from "@/lib/observability";
import { flushQueue, pendingCount } from "@/lib/offlineQueue";
import { onNetworkChange } from "@/lib/native/network";

/**
 * Global realtime fan-out. Mount once at the app root.
 *
 * Subscribes to Postgres changes for every table that has been added to the
 * `supabase_realtime` publication and **patches** the React Query cache
 * in-place — no coarse refetch required.
 *
 * Tables that already have their own per-component channels (notifications,
 * direct_messages, sos_chat, stories, post_reactions, post_polls, profiles)
 * are deliberately skipped to avoid duplicate handlers.
 */

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

type AnyRow = Record<string, unknown>;

/** Patch a flat array in a query cache entry. */
function patchArray(
  arr: AnyRow[],
  event: string,
  row: AnyRow,
  idField = "id",
  action: "prepend" | "append" = "prepend",
): AnyRow[] {
  const rowId = row[idField];
  switch (event) {
    case "INSERT": {
      if (arr.some((item) => item[idField] === rowId)) return arr; // dedup
      return action === "append" ? [...arr, row] : [row, ...arr];
    }
    case "UPDATE":
      return arr.map((item) => (item[idField] === rowId ? { ...item, ...row } : item));
    case "DELETE":
      return arr.filter((item) => item[idField] !== rowId);
    default:
      return arr;
  }
}

/** Patch either flat or InfiniteData cache shapes. */
function patchQueryData(
  old: unknown,
  event: string,
  row: AnyRow,
  idField = "id",
  action: "prepend" | "append" = "prepend",
): unknown {
  if (!old) return old;

  // InfiniteData<T[]>
  if (typeof old === "object" && old !== null && "pages" in (old as any)) {
    const data = old as InfiniteData<AnyRow[]>;
    const rowId = row[idField];

    if (event === "INSERT") {
      if (data.pages.some((p) => p.some((item) => item[idField] === rowId))) return data;
      const pages = [...data.pages];
      const idx = action === "append" ? pages.length - 1 : 0;
      pages[idx] = action === "append" ? [...pages[idx], row] : [row, ...pages[idx]];
      return { ...data, pages };
    }
    return { ...data, pages: data.pages.map((p) => patchArray(p, event, row, idField, action)) };
  }

  // Flat array
  if (Array.isArray(old)) {
    return patchArray(old as AnyRow[], event, row, idField, action);
  }

  return old;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function RealtimeProvider() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setConnected] = useState(true);
  // Join only once the session is restored (and refreshed if it had expired):
  // joining with a stale token got the channel refused on first load, then it
  // retried. Re-join when the signed-in person changes, so row-level security
  // filters changes for the right user.
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (authLoading) return;
    /** Shorthand: invalidate one or more query key roots. */
    const invalidate = (...keys: string[]) => {
      for (const k of keys) queryClient.invalidateQueries({ queryKey: [k] });
    };

    /** Shorthand: patch cache in place. */
    const patch = (
      keys: unknown[][],
      event: string,
      row: AnyRow,
      idField = "id",
      action: "prepend" | "append" = "prepend",
    ) => {
      for (const key of keys) {
        queryClient.setQueryData(key, (old: unknown) =>
          patchQueryData(old, event, row, idField, action),
        );
      }
    };

    let wasLive = false;
    let lastReconnectToast = 0;
    const channel = supabase
      .channel("tw-global-realtime")

      // ── Feed engagement ────────────────────────────────────────────────
      // Likes: patch the post's like count in-place across all feed queries
      .on("postgres_changes", { event: "*", schema: "public", table: "post_likes" },
        (p: any) => {
          const postId = (p.new as any)?.post_id || (p.old as any)?.post_id;
          if (!postId) return;
          // For likes we still do targeted invalidation on the affected post
          // since we need the server count; but we scope it tightly.
          invalidate("community-posts", "post-likes");
        })
      .on("postgres_changes", { event: "*", schema: "public", table: "post_bookmarks" },
        () => invalidate("community-posts", "saved-posts"))
      .on("postgres_changes", { event: "*", schema: "public", table: "post_comments" },
        (p: any) => {
          const pid = (p.new as any)?.post_id || (p.old as any)?.post_id;
          // Targeted: only invalidate the affected post's comments
          if (pid) queryClient.invalidateQueries({ queryKey: ["post-comments", pid] });
          // Update comment count on feed posts
          invalidate("community-posts");
        })
      .on("postgres_changes", { event: "*", schema: "public", table: "post_images" },
        () => invalidate("community-posts"))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "community_posts" },
        (p: any) => {
          const row = p.new as AnyRow;
          // Patch all community-posts queries in place
          queryClient.getQueryCache().findAll({ queryKey: ["community-posts"] }).forEach((q) => {
            queryClient.setQueryData(q.queryKey, (old: unknown) =>
              patchQueryData(old, "UPDATE", row),
            );
          });
        })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "community_posts" },
        (p: any) => {
          const row = p.old as AnyRow;
          queryClient.getQueryCache().findAll({ queryKey: ["community-posts"] }).forEach((q) => {
            queryClient.setQueryData(q.queryKey, (old: unknown) =>
              patchQueryData(old, "DELETE", row),
            );
          });
        })

      // ── Social graph ───────────────────────────────────────────────────
      .on("postgres_changes", { event: "*", schema: "public", table: "friend_requests" },
        () => invalidate(
          "friend-requests-incoming", "friends", "friendship-status", "mutual-friends",
        ))
      .on("postgres_changes", { event: "*", schema: "public", table: "community_members" },
        () => invalidate("clubs", "club", "community-posts"))
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations" },
        (p: any) => {
          const row = (p.new ?? p.old) as AnyRow;
          queryClient.getQueryCache().findAll({ queryKey: ["conversations"] }).forEach((q) => {
            queryClient.setQueryData(q.queryKey, (old: unknown) =>
              patchQueryData(old, p.eventType, row),
            );
          });
        })

      // ── Planning ───────────────────────────────────────────────────────
      .on("postgres_changes", { event: "*", schema: "public", table: "group_trips" },
        (p: any) => {
          const row = (p.new ?? p.old) as AnyRow;
          patch([["group-trips"]], p.eventType, row);
        })
      .on("postgres_changes", { event: "*", schema: "public", table: "group_trip_participants" },
        () => invalidate("group-trips"))
      .on("postgres_changes", { event: "*", schema: "public", table: "ride_plans" },
        (p: any) => {
          const row = (p.new ?? p.old) as AnyRow;
          patch([["ride-plans"]], p.eventType, row);
        })
      .on("postgres_changes", { event: "*", schema: "public", table: "ride_participants" },
        () => invalidate("ride-plans", "ride-participants"))

      // ── Safety ─────────────────────────────────────────────────────────
      .on("postgres_changes", { event: "*", schema: "public", table: "road_reports" },
        (p: any) => {
          const row = (p.new ?? p.old) as AnyRow;
          patch([["road-reports"]], p.eventType, row);
        })
      .on("postgres_changes", { event: "*", schema: "public", table: "pit_stops" },
        (p: any) => {
          const row = (p.new ?? p.old) as AnyRow;
          patch([["pit-stops"]], p.eventType, row);
        })
      .on("postgres_changes", { event: "*", schema: "public", table: "pit_stop_votes" },
        () => invalidate("pit-stops", "pit-stop-votes"))
      // Refetch rather than patch: the list joins each rider's profile, which the raw row lacks.
      // This is the only sos_requests channel (useSosRequests used to open its own).
      .on("postgres_changes", { event: "*", schema: "public", table: "sos_requests" },
        () => invalidate("sos-requests", "my-sos"))

      // ── Live ride (P7.6a): members only, by RLS ─────────────────────────
      // Positions change every 30 s per rider, so patch them in place.
      .on("postgres_changes", { event: "*", schema: "public", table: "live_positions" },
        (p: any) => {
          const row = (p.new ?? p.old) as AnyRow;
          if (p.eventType === "DELETE" || !row?.ride_id) {
            invalidate("live-ride-positions");
            return;
          }
          queryClient.setQueryData(["live-ride-positions", row.ride_id], (old: unknown) => {
            if (!Array.isArray(old)) return old;
            const rest = (old as AnyRow[]).filter((r) => r.user_id !== row.user_id);
            return [...rest, row];
          });
        })
      .on("postgres_changes", { event: "*", schema: "public", table: "live_ride_members" },
        () => invalidate("live-ride"))
      .on("postgres_changes", { event: "*", schema: "public", table: "live_rides" },
        () => invalidate("live-ride"))
      .on("postgres_changes", { event: "*", schema: "public", table: "live_checkins" },
        () => invalidate("live-ride"))

      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
        recordRealtime("tw-global-realtime", status);
        if (status === "SUBSCRIBED") wasLive = true;
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn("[realtime] channel status:", status);
          // The client retries by itself. Only tell people when live updates that
          // were working drop, and not more than once a minute: on every first
          // load this popped up over the header (P5.8).
          const now = Date.now();
          if (wasLive && now - lastReconnectToast > 60_000) {
            lastReconnectToast = now;
            toast({ title: "Reconnecting…", description: "Restoring live updates" });
          }
        }
        if (status === "SUBSCRIBED" && pendingCount() > 0) {
          flushQueue().then(({ ok, failed }) => {
            if (ok > 0) toast({ title: "Synced offline changes", description: `${ok} sent${failed ? `, ${failed} retry pending` : ""}` });
          });
        }
      });

    // Reconnect & refetch active queries when the browser comes back online
    const onOnline = () => {
      queryClient.invalidateQueries();
      void flushQueue();
      toast({ title: "Back online", description: "Refreshing latest data" });
    };
    const onOffline = () => {
      toast({ title: "You're offline", description: "Changes will sync when you reconnect", variant: "destructive" });
    };
    const stopNetwork = onNetworkChange((online) => (online ? onOnline() : onOffline()));

    return () => {
      stopNetwork();
      supabase.removeChannel(channel);
    };
  }, [queryClient, toast, authLoading, userId]);

  return null;
}