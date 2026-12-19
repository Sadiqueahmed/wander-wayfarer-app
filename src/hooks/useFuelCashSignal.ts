/**
 * Data for the Fuel & Cash radar and signal reports (P7.4). Reports made with
 * no connection are queued and sent when the rider is back online
 * (lib/offlineQueue), since "no signal" is exactly when riders want to report.
 */
import { isOnline } from "@/lib/native/network";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { enqueueInsert } from "@/lib/offlineQueue";
import { fetchOsmFood, fetchOsmPlaces, snapCenter, type SupplyKind } from "@/lib/osm";
import { SUPPLY_REPORT_COLUMNS, SUPPLY_REPORT_HOURS, type SupplyReport, type SupplyStatus } from "@/lib/fuelCash";
import { NETWORK_FETCH_DEG, NETWORK_REPORT_COLUMNS, NETWORK_REPORT_DAYS, type Carrier, type NetworkReport, type Signal } from "@/lib/network";

type Point = { lat: number; lng: number };

export const radarKeys = {
  osm: (c: Point | null) => ["osm-supplies", c?.lat, c?.lng] as const,
  food: (c: Point | null) => ["osm-food", c?.lat, c?.lng] as const,
  supply: ["supply-reports"] as const,
  network: (c: Point | null) => ["network-reports", c?.lat, c?.lng] as const,
};

/**
 * OSM places around the snapped point: fuel and ATMs for the radar, hospitals
 * and repair shops for help points. One cached query serves both. Cached for
 * hours: these places don't move.
 */
export function useOsmPlaces(origin: Point | null) {
  const center = origin ? snapCenter(origin) : null;
  return useQuery({
    queryKey: radarKeys.osm(center),
    enabled: Boolean(center),
    queryFn: ({ signal }) => fetchOsmPlaces(center!, signal),
    staleTime: 6 * 3_600_000,
    gcTime: 12 * 3_600_000,
    retry: 1,
  });
}

/** Places to eat around the snapped point (R2.4), fetched only while `enabled` (Dhaba is open). */
export function useOsmFood(origin: Point | null, enabled: boolean) {
  const center = origin ? snapCenter(origin) : null;
  return useQuery({
    queryKey: radarKeys.food(center),
    enabled: enabled && Boolean(center),
    queryFn: ({ signal }) => fetchOsmFood(center!, signal),
    staleTime: 6 * 3_600_000,
    gcTime: 12 * 3_600_000,
    retry: 1,
  });
}

/** Every fuel and cash report from the last day (small: one row per rider per place). */
export function useSupplyReports(enabled = true) {
  return useQuery({
    queryKey: radarKeys.supply,
    enabled,
    queryFn: async (): Promise<SupplyReport[]> => {
      const since = new Date(Date.now() - SUPPLY_REPORT_HOURS * 3_600_000).toISOString();
      const { data, error } = await supabase
        .from("supply_reports")
        .select(SUPPLY_REPORT_COLUMNS)
        .gt("observed_at", since)
        .order("observed_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 2 * 60_000,
  });
}

/** Signal reports in a box around the snapped point. */
export function useNetworkReports(origin: Point | null) {
  const center = origin ? snapCenter(origin) : null;
  return useQuery({
    queryKey: radarKeys.network(center),
    enabled: Boolean(center),
    queryFn: async (): Promise<NetworkReport[]> => {
      const { lat, lng } = center!;
      const since = new Date(Date.now() - NETWORK_REPORT_DAYS * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from("network_reports")
        .select(NETWORK_REPORT_COLUMNS)
        .gte("lat", lat - NETWORK_FETCH_DEG)
        .lte("lat", lat + NETWORK_FETCH_DEG)
        .gte("lng", lng - NETWORK_FETCH_DEG)
        .lte("lng", lng + NETWORK_FETCH_DEG)
        .gt("observed_at", since)
        .order("observed_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });
}

/** A fetch that never reached the server (no code from Postgres or PostgREST). */
const isNetworkFailure = (error: { code?: string; message?: string }) =>
  !error.code && /fetch|network|load failed/i.test(error.message ?? "");

/** Inserts now, or queues it when there's no connection. Resolves with whether it was queued. */
async function insertOrQueue(
  table: "supply_reports" | "network_reports",
  values: Record<string, unknown>,
): Promise<{ queued: boolean }> {
  if (!isOnline()) {
    enqueueInsert(table, values);
    return { queued: true };
  }
  // @ts-expect-error - the two tables take different rows; callers build the right one
  const { error } = await supabase.from(table).insert(values);
  if (!error) return { queued: false };
  if (isNetworkFailure(error)) {
    enqueueInsert(table, values);
    return { queued: true };
  }
  throw error;
}

export interface NewSupplyReport {
  kind: SupplyKind;
  status: SupplyStatus;
  helpPointId: string | null;
  osmRef: string | null;
}

export function useReportSupply() {
  const qc = useQueryClient();
  return useMutation({
    // Run offline too: insertOrQueue queues it (React Query would otherwise pause it).
    networkMode: "always",
    mutationFn: (r: NewSupplyReport) =>
      insertOrQueue("supply_reports", {
        kind: r.kind,
        status: r.status,
        help_point_id: r.helpPointId,
        osm_ref: r.osmRef,
        observed_at: new Date().toISOString(),
      }),
    onSuccess: ({ queued }) => {
      if (!queued) void qc.invalidateQueries({ queryKey: radarKeys.supply });
    },
  });
}

export interface NewSignalReport {
  carrier: Carrier;
  signal: Signal;
  lat: number;
  lng: number;
}

export function useReportSignal() {
  const qc = useQueryClient();
  return useMutation({
    // Run offline too: insertOrQueue queues it (React Query would otherwise pause it).
    networkMode: "always",
    mutationFn: (r: NewSignalReport) =>
      insertOrQueue("network_reports", {
        carrier: r.carrier,
        signal: r.signal,
        lat: r.lat,
        lng: r.lng,
        observed_at: new Date().toISOString(),
      }),
    onSuccess: ({ queued }) => {
      if (!queued) void qc.invalidateQueries({ queryKey: ["network-reports"] });
    },
  });
}

/** A rider-facing message for a refused report. */
export function reportErrorMessage(error: unknown): string {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === "22023" || e?.code === "54000") return e.message ?? "Please check the details.";
  if (e?.code === "42501") return "Please sign in again to send a report.";
  return "Couldn't send that. Please try again.";
}
