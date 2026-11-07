import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SEED_EVENTS } from "@/data/northeastEvents";
import type { NortheastEvent } from "@/types/event";
import { activeEvents } from "@/lib/events/lifecycle";

/** PostgREST / Postgres "relation does not exist" (migration not applied yet). */
const MISSING_TABLE_CODES = new Set(["PGRST205", "42P01"]);

async function fetchEvents(): Promise<NortheastEvent[]> {
  const { data, error } = await supabase
    .from("northeast_events")
    .select("*")
    .eq("is_published", true)
    .order("start_date", { ascending: true });
  if (error) {
    if (MISSING_TABLE_CODES.has(error.code)) return SEED_EVENTS;
    throw error;
  }
  return data && data.length > 0 ? data : SEED_EVENTS;
}

/** Festival editions from the database, falling back to the bundled seed (also on network errors). */
export function useNortheastEvents(): NortheastEvent[] {
  const { data } = useQuery({
    queryKey: ["northeast-events"],
    queryFn: fetchEvents,
    staleTime: 60 * 60_000,
    placeholderData: SEED_EVENTS,
  });
  return data ?? SEED_EVENTS;
}

/** Live and upcoming festival editions, soonest first. */
export function useUpcomingFestivals(limit: number): NortheastEvent[] {
  const events = useNortheastEvents();
  return useMemo(() => activeEvents(events).slice(0, limit), [events, limit]);
}
