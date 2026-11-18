import { useEffect, useMemo, useState } from "react";
import { useNortheastEvents } from "@/hooks/useNortheastEvents";
import { nermSeason, type NermSeason } from "@/lib/events/nerm";

/** "Now", refreshed every minute (for countdowns and the season's phase). */
export function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** The riders' meet (NERM) in season right now, or null. */
export function useNermSeason(): NermSeason | null {
  const events = useNortheastEvents();
  const now = useMinuteClock();
  return useMemo(() => nermSeason(events, now), [events, now]);
}
