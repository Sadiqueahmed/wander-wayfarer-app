/**
 * Ride Mode data (P7.5): the trips saved for offline, a trip's route line,
 * and "Save for this trip", which stores OpenStreetMap places, Mapbox's pumps
 * and ATMs, help points and riders' reports along the route on the device.
 *
 * IndexedDB reads run with networkMode "always": they must work with no signal.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { helpKeys } from "@/hooks/useHelpPoints";
import { radarKeys } from "@/hooks/useFuelCashSignal";
import { SUPPLY_REPORT_COLUMNS, SUPPLY_REPORT_HOURS, type SupplyReport } from "@/lib/fuelCash";
import type { HelpPoint } from "@/lib/helpPoints";
import { NETWORK_REPORT_COLUMNS, NETWORK_REPORT_DAYS, type NetworkReport } from "@/lib/network";
import { fetchOsmPlaces, type OsmPlace } from "@/lib/osm";
import { RIDE_DATA_VERSION, type RideData } from "@/lib/offline/rideData";
import { getPack, getRideData, listPacks, requestPersistence, saveRideData } from "@/lib/offline/store";
import { nearRoute, routeBox, routeCells, unionBy } from "@/lib/ride";
import { fetchRouteServices, type RouteService } from "@/lib/route-intel/scarcity";
import { MAPBOX_TOKEN, isMapboxConfigured } from "@/config/mapbox";

export const rideKeys = {
  trips: ["ride", "trips"] as const,
  line: (id: string | null) => ["ride", "line", id] as const,
  data: (id: string | null) => ["ride", "data", id] as const,
};

/** Trips saved for offline (newest first). */
export function useSavedTrips() {
  return useQuery({ queryKey: rideKeys.trips, queryFn: listPacks, networkMode: "always", staleTime: 60_000 });
}

/** The route line of a saved trip. */
export function useTripLine(id: string | null) {
  return useQuery({
    queryKey: rideKeys.line(id),
    enabled: Boolean(id),
    networkMode: "always",
    staleTime: Infinity,
    queryFn: async () => (await getPack(id!))?.sketch ?? null,
  });
}

/** What "Save for this trip" stored, if anything. */
export function useRideData(id: string | null) {
  return useQuery({
    queryKey: rideKeys.data(id),
    enabled: Boolean(id),
    networkMode: "always",
    staleTime: Infinity,
    queryFn: async () => (await getRideData(id!)) ?? null,
  });
}

/** Signal reports in a box (Ride Mode looks further ahead than /road's 11 km box). */
async function fetchNetworkBox(box: ReturnType<typeof routeBox>, limit: number): Promise<NetworkReport[]> {
  const since = new Date(Date.now() - NETWORK_REPORT_DAYS * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("network_reports")
    .select(NETWORK_REPORT_COLUMNS)
    .gte("lat", box.minLat)
    .lte("lat", box.maxLat)
    .gte("lng", box.minLng)
    .lte("lng", box.maxLng)
    .gt("observed_at", since)
    .order("observed_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

/** Signal reports within ~55 km of the rider, for "signal ahead" while online. */
export function useRideNetworkReports(center: { lat: number; lng: number } | null) {
  const c = center ? { lat: Math.round(center.lat * 10) / 10, lng: Math.round(center.lng * 10) / 10 } : null;
  return useQuery({
    queryKey: ["network-reports", "ride", c?.lat, c?.lng],
    enabled: Boolean(c),
    queryFn: () =>
      fetchNetworkBox({ minLat: c!.lat - 0.5, maxLat: c!.lat + 0.5, minLng: c!.lng - 0.5, maxLng: c!.lng + 0.5 }, 1000),
    staleTime: 10 * 60_000,
  });
}

async function fetchHelpPoints(qc: QueryClient): Promise<HelpPoint[]> {
  return qc.fetchQuery({
    queryKey: helpKeys.list,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("help_points").select("*").order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return data ?? [];
    },
  });
}

async function fetchSupplyReports(qc: QueryClient): Promise<SupplyReport[]> {
  return qc.fetchQuery({
    queryKey: radarKeys.supply,
    staleTime: 2 * 60_000,
    queryFn: async () => {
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
  });
}

export interface SaveProgress {
  done: number;
  total: number;
}

/**
 * Saves Ride Mode data along a trip's route. OSM is asked one grid cell at a
 * time (politely, in order); a cell that fails is skipped and counted.
 */
export function useSaveRideData(onProgress?: (p: SaveProgress) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<RideData> => {
      const pack = await getPack(id);
      const line = pack?.sketch ?? [];
      if (line.length < 2) throw new Error("This trip has no route saved. Save it again from the planner.");
      const { cells, truncated } = routeCells(line);
      const total = cells.length + 1;
      onProgress?.({ done: 0, total });

      const [helpPoints, supply, network, mapbox] = await Promise.all([
        fetchHelpPoints(qc),
        fetchSupplyReports(qc),
        fetchNetworkBox(routeBox(line), 3000),
        // Route intel's pumps and ATMs (R1.35d). It throws on a partial answer;
        // then the pack just has no "last fuel" warning.
        isMapboxConfigured
          ? fetchRouteServices(line, MAPBOX_TOKEN).catch((): RouteService[] | null => null)
          : Promise.resolve<RouteService[] | null>(null),
      ]);
      onProgress?.({ done: 1, total });

      let osm: OsmPlace[] = [];
      let missed = 0;
      for (const [i, cell] of cells.entries()) {
        try {
          const places = await qc.fetchQuery({
            queryKey: radarKeys.osm(cell),
            queryFn: ({ signal }) => fetchOsmPlaces(cell, signal),
            staleTime: 6 * 3_600_000,
          });
          osm = unionBy(osm, places, (p) => p.ref);
        } catch {
          missed++;
        }
        onProgress?.({ done: i + 2, total });
      }
      if (missed === cells.length) throw new Error("OpenStreetMap isn't answering right now. Try again in a few minutes.");

      const keptOsm = nearRoute(osm, line);
      const keptHelp = nearRoute(helpPoints, line);
      const refs = new Set(keptOsm.map((p) => p.ref));
      const ids = new Set(keptHelp.map((p) => p.id));
      const data: RideData = {
        version: RIDE_DATA_VERSION,
        id,
        savedAt: new Date().toISOString(),
        osm: keptOsm,
        helpPoints: keptHelp,
        network: nearRoute(network, line),
        supply: supply.filter((r) => (r.help_point_id ? ids.has(r.help_point_id) : r.osm_ref !== null && refs.has(r.osm_ref))),
        mapbox,
        missedCells: missed,
        truncated,
      };
      await saveRideData(data);
      void requestPersistence();
      return data;
    },
    onSuccess: (data) => qc.setQueryData(rideKeys.data(data.id), data),
  });
}
