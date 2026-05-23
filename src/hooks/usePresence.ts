import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Heartbeat updater: writes profiles.last_seen_at every 60s while the tab is visible.
 */
export function usePresence() {
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const beat = async () => {
      if (document.hidden) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      await supabase
        .from("profiles")
        .update({ last_seen_at: new Date().toISOString() } as any)
        .eq("user_id", user.id);
    };

    beat();
    timer = setInterval(beat, 60_000);
    const onVis = () => { if (!document.hidden) beat(); };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
}