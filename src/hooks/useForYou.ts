/**
 * "For you" suggestions (src/lib/suggest.ts) for whoever is looking:
 * signed in, from their newest trips; signed out, places good this month.
 * "Not interested" is kept on this device for now (v1).
 */
import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useExplorePlaces, type ExplorePlace } from "@/hooks/useExplorePlaces";
import { useSaved } from "@/hooks/useSaved";
import { loadStateAt, NE_STATES } from "@/lib/passport";
import { readDismissed, suggestWithAnchor, writeDismissed, type Suggestion, type SuggestResult, type SuggestTrip } from "@/lib/suggest";
import { track } from "@/lib/telemetry/analytics";

const STATE_NAME = new Map(NE_STATES.map((s) => [s.code, s.name]));

export function useForYou({ limit = 6 }: { limit?: number } = {}) {
  const { user } = useAuth();
  const places = useExplorePlaces();
  const { rows: saved } = useSaved();
  const [dismissed, setDismissed] = useState<string[]>(readDismissed);

  const trips = useQuery({
    queryKey: ["for-you", "trips", user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<SuggestTrip[]> => {
      const { data, error } = await supabase
        .from("trips")
        .select("id, end_location, trip_data, updated_at")
        .eq("user_id", user!.id)
        .order("updated_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
  });

  // State borders (the passport's lookup), only once the rider has trips.
  const stateAt = useQuery({
    queryKey: ["ne-state-at"],
    queryFn: loadStateAt,
    enabled: (trips.data?.length ?? 0) > 0,
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: "always",
  });

  const month = new Date().getMonth();
  const result = useMemo((): SuggestResult<ExplorePlace> => {
    if (!places.data) return { items: [], anchorName: null };
    const at = stateAt.data;
    return suggestWithAnchor({
      places: places.data,
      trips: trips.data ?? [],
      savedIds: (saved ?? []).filter((r) => r.kind === "place").map((r) => r.item_id),
      dismissed,
      month,
      stateOf: at ? (p) => { const code = at(p); return code ? STATE_NAME.get(code) ?? null : null; } : undefined,
      limit,
    });
  }, [places.data, trips.data, saved, dismissed, month, stateAt.data, limit]);

  const dismiss = useCallback((s: Suggestion) => {
    setDismissed((prev) => {
      const next = [...prev.filter((id) => id !== s.place.id), s.place.id];
      writeDismissed(next);
      return next;
    });
    track("suggestion_dismissed", { kind: s.kind });
  }, []);

  /** Undo a "Not interested". */
  const undo = useCallback((id: string) => {
    setDismissed((prev) => {
      const next = prev.filter((x) => x !== id);
      writeDismissed(next);
      return next;
    });
  }, []);

  const opened = useCallback((s: Suggestion) => track("suggestion_opened", { kind: s.kind }), []);

  const suggestions = result.items;
  return {
    suggestions,
    anchorName: result.anchorName,
    undo,
    isLoading: places.isLoading || (!!user && trips.isLoading),
    /** True when the row is built from the rider's own trips. */
    personal: suggestions.some((s) => s.kind !== "season"),
    month,
    dismiss,
    opened,
  };
}
