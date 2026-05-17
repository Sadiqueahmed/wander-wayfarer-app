import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Subscribes to all changes on the `profiles` table and invalidates any
 * cached query that embeds a user's name/avatar (community posts, comments,
 * group trips, photos). Mount once at the app root.
 */
export function useProfileRealtime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel("profiles-realtime")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["community-posts"] });
          queryClient.invalidateQueries({ queryKey: ["post-comments"] });
          queryClient.invalidateQueries({ queryKey: ["community-photos"] });
          queryClient.invalidateQueries({ queryKey: ["group-trips"] });
          queryClient.invalidateQueries({ queryKey: ["diary-feed"] });
          queryClient.invalidateQueries({ queryKey: ["reach-leaderboard"] });
          queryClient.invalidateQueries({ queryKey: ["friends"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
}