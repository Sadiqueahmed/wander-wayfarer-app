/**
 * Cafe stops (R1.45): a cafe's details, the "Still open?" answer, and the
 * cafes an admin closed for good (hidden everywhere).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isOnline } from "@/lib/native/network";
import { enqueueInsert } from "@/lib/offlineQueue";
import type { CafeAnswer, CafeChange, CafeDetails } from "@/lib/cafes";

export const cafeKeys = {
  all: ["cafe"] as const,
  details: (id: string | undefined) => ["cafe", "details", id] as const,
  closed: ["cafe", "closed"] as const,
  home: (ids: string[]) => ["cafe", "home", ids] as const,
};

export function useCafeDetails(destinationId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: cafeKeys.details(destinationId),
    enabled: enabled && !!destinationId,
    queryFn: async (): Promise<CafeDetails | null> => {
      const { data, error } = await supabase
        .from("cafe_details")
        .select("*")
        .eq("destination_id", destinationId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60_000,
  });
}

/**
 * Ids of cafes an admin closed for good. Lists drop these. Never throws: a
 * failed lookup (or a database without the cafe tables yet) hides nothing.
 */
export async function fetchClosedCafeIds(): Promise<Set<string>> {
  try {
    const { data, error } = await supabase.from("cafe_details").select("destination_id").eq("status", "closed_for_good");
    if (error) return new Set();
    return new Set((data ?? []).map((r) => r.destination_id));
  } catch {
    return new Set();
  }
}

/** A fetch that never reached the server (no code from Postgres or PostgREST). */
const isNetworkFailure = (error: { code?: string; message?: string }) =>
  !error.code && /fetch|network|load failed/i.test(error.message ?? "");

export interface CafeReportInput {
  destinationId: string;
  answer: CafeAnswer;
  changes: CafeChange[];
}

/** Sends the answer, or queues it with no connection. Resolves with whether it was queued. */
export function useReportCafe() {
  const qc = useQueryClient();
  return useMutation({
    // Run offline too: the answer is queued (React Query would otherwise pause it).
    networkMode: "always",
    mutationFn: async (r: CafeReportInput): Promise<{ queued: boolean }> => {
      const values = { destination_id: r.destinationId, answer: r.answer, changes: r.changes };
      if (!isOnline()) {
        enqueueInsert("cafe_reports", values);
        return { queued: true };
      }
      const { error } = await supabase.from("cafe_reports").insert(values);
      if (!error) return { queued: false };
      if (isNetworkFailure(error)) {
        enqueueInsert("cafe_reports", values);
        return { queued: true };
      }
      throw error;
    },
    onSuccess: ({ queued }, r) => {
      if (!queued) void qc.invalidateQueries({ queryKey: cafeKeys.details(r.destinationId) });
    },
  });
}
