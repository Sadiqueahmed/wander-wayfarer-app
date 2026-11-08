import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { STAY_LISTING_TYPES, type Stay, type StayInsert } from "@/types/stay";
import { toRentalAgency, type RentalAgency } from "@/lib/listings/rentals";

export const stayKeys = {
  all: ["stays"] as const,
  rentals: ["stays", "rentals"] as const,
};

/** PostgREST / Postgres codes for "relation does not exist" (migration not applied yet). */
const MISSING_TABLE_CODES = new Set(["PGRST205", "42P01"]);

async function fetchStays(): Promise<{ stays: Stay[]; tableReady: boolean }> {
  const { data, error } = await supabase
    .from("stays")
    .select("*")
    .in("listing_type", [...STAY_LISTING_TYPES])
    .order("created_at", { ascending: false });

  if (error) {
    if (MISSING_TABLE_CODES.has(error.code)) {
      return { stays: [], tableReady: false };
    }
    throw error;
  }

  // Real (verified or own pending) stays only.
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

/** Verified bike and car rental listings (P5.1). */
export function useRentals() {
  const query = useQuery({
    queryKey: stayKeys.rentals,
    queryFn: async (): Promise<RentalAgency[]> => {
      const { data, error } = await supabase
        .from("stays")
        .select("*")
        .eq("listing_type", "vehicle_rental")
        .eq("status", "verified")
        .order("name");
      if (error) throw error;
      return (data ?? []).map(toRentalAgency).filter((a): a is RentalAgency => a !== null);
    },
    staleTime: 10 * 60_000,
  });
  return { rentals: query.data ?? [], isLoading: query.isLoading, error: query.error };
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
