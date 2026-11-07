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

const eventsQuery = {
  queryKey: ["northeast-events"],
  queryFn: fetchEvents,
  staleTime: 60 * 60_000,
  placeholderData: SEED_EVENTS,
};

/** Festival editions from the database, falling back to the bundled seed (also on network errors). */
export function useNortheastEvents(): NortheastEvent[] {
  const { data } = useQuery(eventsQuery);
  return data ?? SEED_EVENTS;
}

/**
 * The same list, plus whether the database has answered yet. Pages that look
 * a festival up by slug wait for it, so a row that isn't in the seed doesn't
 * flash "not found".
 */
export function useFestivalCalendar(): { events: NortheastEvent[]; settled: boolean } {
  // isFetched is also true after a failed fetch, when the seed is all we have.
  const { data, isFetched } = useQuery(eventsQuery);
  return { events: data ?? SEED_EVENTS, settled: isFetched };
}

/** Live and upcoming festival editions, soonest first. */
export function useUpcomingFestivals(limit: number): NortheastEvent[] {
  const events = useNortheastEvents();
  return useMemo(() => activeEvents(events).slice(0, limit), [events, limit]);
}
