import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { STAY_LISTING_TYPES, type Stay, type StayInsert } from "@/types/stay";
import { toRentalAgency, type RentalAgency } from "@/lib/listings/rentals";
import { isOnline } from "@/lib/native/network";

/** The last stays list, kept on the phone so /stays works with no signal (Stays S2). */
const SAVED_KEY = "ridgeloom-stays-saved";
/** Hosts' numbers rarely change, but a list this old isn't worth trusting. */
const SAVED_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function readSavedStays(now = Date.now()): { stays: Stay[]; savedAt: number } | null {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null") as { stays?: unknown; savedAt?: unknown } | null;
    if (!v || !Array.isArray(v.stays) || typeof v.savedAt !== "number" || now - v.savedAt > SAVED_MAX_AGE_MS) return null;
    return { stays: v.stays as Stay[], savedAt: v.savedAt };
  } catch {
    return null;
  }
}

function saveStays(stays: Stay[]) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify({ stays, savedAt: Date.now() }));
  } catch {
    /* storage full or blocked: the list just isn't kept */
  }
}

export const stayKeys = {
  all: ["stays"] as const,
  rentals: ["stays", "rentals"] as const,
};

/** PostgREST / Postgres codes for "relation does not exist" (migration not applied yet). */
const MISSING_TABLE_CODES = new Set(["PGRST205", "42P01"]);

interface StaysResult {
  stays: Stay[];
  tableReady: boolean;
  /** Set when this is the saved list because there's no signal: when it was saved. */
  savedAt?: number;
}

async function fetchStays(): Promise<StaysResult> {
  const saved = () => {
    const s = readSavedStays();
    return s ? { stays: s.stays, tableReady: true, savedAt: s.savedAt } : null;
  };
  if (!isOnline()) {
    const s = saved();
    if (s) return s;
  }
  let res;
  try {
    res = await fetchLiveStays();
  } catch (e) {
    // No data even though the phone says online (a hill, a dead tower): the saved list if there is one.
    const s = saved();
    if (s) return s;
    throw e;
  }
  if (res.tableReady) saveStays(res.stays);
  return res;
}

async function fetchLiveStays(): Promise<StaysResult> {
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
    // Run with no signal too: the saved list answers then.
    networkMode: "always",
    staleTime: 5 * 60_000,
    placeholderData: { stays: [], tableReady: true },
  });

  return {
    stays: query.data?.stays ?? [],
    tableReady: query.data?.tableReady ?? true,
    /** When the list shown was saved, if it's the saved one (no signal). */
    savedAt: query.data?.savedAt ?? null,
    // The empty placeholder isn't an answer yet: still loading until the first fetch lands.
    isLoading: query.isLoading || query.isPlaceholderData,
    error: query.error,
  };
}

/**
 * One listing of any type, for its page (P5.2). RLS returns verified listings
 * to everyone and pending ones only to the person who added them (and admins),
 * so `null` means "not found or not yours to see".
 */
export function useStay(id: string | null) {
  return useQuery({
    queryKey: [...stayKeys.all, "one", id] as const,
    enabled: !!id,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Stay | null> => {
      const { data, error } = await supabase.from("stays").select("*").eq("id", id as string).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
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
      queryClient.invalidateQueries({ queryKey: ["host"] });
    },
  });
}
