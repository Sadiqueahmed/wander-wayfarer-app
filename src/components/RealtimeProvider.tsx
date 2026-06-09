import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { recordRealtime } from "@/lib/observability";
import { flushQueue, pendingCount } from "@/lib/offlineQueue";

/**
 * Global realtime fan-out. Mount once at the app root.
 *
 * Subscribes to Postgres changes for every table that has been added to the
 * `supabase_realtime` publication and invalidates the React Query keys that
 * embed that table's data. This keeps every connected client live without
 * each component opening its own channel.
 *
 * The hooks for `notifications`, `direct_messages`, `community_posts`
 * (NewPostsPill), `sos_chat`, `stories`, `post_reactions`, `post_polls`,
 * and `profiles` already manage their own channels — we deliberately skip
 * those tables here to avoid duplicate handlers.
 */
export default function RealtimeProvider() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setConnected] = useState(true);

  useEffect(() => {
    const invalidate = (...keys: string[]) => {
      for (const k of keys) queryClient.invalidateQueries({ queryKey: [k] });
    };

    const channel = supabase
      .channel("tw-global-realtime")

      // ── Feed engagement ────────────────────────────────────────────────
      .on("postgres_changes", { event: "*", schema: "public", table: "post_likes" },
        () => invalidate("community-posts", "post-likes"))
      .on("postgres_changes", { event: "*", schema: "public", table: "post_bookmarks" },
        () => invalidate("community-posts", "saved-posts"))
      .on("postgres_changes", { event: "*", schema: "public", table: "post_comments" },
        (p: any) => {
          invalidate("community-posts");
          const pid = (p.new as any)?.post_id || (p.old as any)?.post_id;
          if (pid) queryClient.invalidateQueries({ queryKey: ["post-comments", pid] });
        })
      .on("postgres_changes", { event: "*", schema: "public", table: "post_images" },
        () => invalidate("community-posts"))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "community_posts" },
        () => invalidate("community-posts"))
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "community_posts" },
        () => invalidate("community-posts"))

      // ── Social graph ───────────────────────────────────────────────────
      .on("postgres_changes", { event: "*", schema: "public", table: "friend_requests" },
        () => invalidate(
          "friend-requests-incoming", "friends", "friendship-status", "mutual-friends",
        ))
      .on("postgres_changes", { event: "*", schema: "public", table: "community_members" },
        () => invalidate("communities", "community-members", "community-posts"))
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations" },
        () => invalidate("conversations"))

      // ── Planning ───────────────────────────────────────────────────────
      .on("postgres_changes", { event: "*", schema: "public", table: "group_trips" },
        () => invalidate("group-trips"))
      .on("postgres_changes", { event: "*", schema: "public", table: "group_trip_participants" },
        () => invalidate("group-trips"))
      .on("postgres_changes", { event: "*", schema: "public", table: "ride_plans" },
        () => invalidate("ride-plans"))
      .on("postgres_changes", { event: "*", schema: "public", table: "ride_participants" },
        () => invalidate("ride-plans", "ride-participants"))

      // ── Safety ─────────────────────────────────────────────────────────
      .on("postgres_changes", { event: "*", schema: "public", table: "road_reports" },
        () => invalidate("road-reports"))
      .on("postgres_changes", { event: "*", schema: "public", table: "pit_stops" },
        () => invalidate("pit-stops"))
      .on("postgres_changes", { event: "*", schema: "public", table: "pit_stop_votes" },
        () => invalidate("pit-stops", "pit-stop-votes"))
      .on("postgres_changes", { event: "*", schema: "public", table: "sos_requests" },
        () => invalidate("sos-requests"))

      // ── Vendor ─────────────────────────────────────────────────────────
      .on("postgres_changes", { event: "*", schema: "public", table: "rental_leads" },
        (p: any) => {
          invalidate("rental-leads");
          if (p.eventType === "INSERT") {
            const l = p.new as any;
            // Only vendors land on /vendor-dashboard, so a toast there is fine.
            if (window.location.pathname.startsWith("/vendor-dashboard")) {
              toast({ title: "New rental lead", description: `${l.vehicle_name} — ${l.destination || "no destination"}` });
            }
          }
        })

      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
        recordRealtime("tw-global-realtime", status);
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn("[realtime] channel status:", status);
          toast({ title: "Reconnecting…", description: "Restoring live updates" });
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
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      supabase.removeChannel(channel);
    };
  }, [queryClient, toast]);

  return null;
}