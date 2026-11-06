import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { DEMO_STAYS } from "@/data/demoStays";
import type { Stay, StayInsert } from "@/types/stay";

export const stayKeys = {
  all: ["stays"] as const,
};

/** PostgREST / Postgres codes for "relation does not exist" (migration not applied yet). */
const MISSING_TABLE_CODES = new Set(["PGRST205", "42P01"]);

async function fetchStays(): Promise<{ stays: Stay[]; tableReady: boolean }> {
  const { data, error } = await supabase
    .from("stays")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    if (MISSING_TABLE_CODES.has(error.code)) {
      return { stays: DEMO_STAYS, tableReady: false };
    }
    throw error;
  }

  // Live table: real (verified or own pending) stays only. Demo data is shown
  // only while the table does not exist yet.
  return { stays: data ?? [], tableReady: true };
}

export function useStays() {
  const query = useQuery({
    queryKey: stayKeys.all,
    queryFn: fetchStays,
    staleTime: 5 * 60_000,
    placeholderData: { stays: [], tableReady: true },
  });

  return {
    stays: query.data?.stays ?? [],
    tableReady: query.data?.tableReady ?? true,
    isLoading: query.isLoading,
    error: query.error,
  };
}

export type StaySubmission = Omit<StayInsert, "id" | "status" | "submitted_by" | "created_at" | "updated_at">;

export function useSubmitStay() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (submission: StaySubmission) => {
      if (!user) throw new Error("Sign in to add a homestay");
      const { error } = await supabase
        .from("stays")
        .insert({ ...submission, status: "pending", submitted_by: user.id });
      if (error) {
        if (MISSING_TABLE_CODES.has(error.code)) {
          throw new Error("Homestay submissions open soon. The stays database isn't live yet.");
        }
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stayKeys.all });
    },
  });
}
