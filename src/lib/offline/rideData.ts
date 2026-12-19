/**
 * Ride Mode data saved for a trip (P7.5): OpenStreetMap places, help points
 * and riders' reports along the trip's route, so "next fuel" and "signal
 * ahead" work with no signal. Stored in IndexedDB next to the trip pack, under
 * the same id, and deleted with it.
 */
import type { SupplyReport } from "@/lib/fuelCash";
import type { HelpPoint } from "@/lib/helpPoints";
import type { NetworkReport } from "@/lib/network";
import type { OsmPlace } from "@/lib/osm";
import type { RouteService } from "@/lib/route-intel/scarcity";

export const RIDE_DATA_VERSION = 1;

export interface RideData {
  version: number;
  /** The trip pack's id. */
  id: string;
  savedAt: string;
  osm: OsmPlace[];
  helpPoints: HelpPoint[];
  network: NetworkReport[];
  /** Fuel and cash reports: only good for a day, but better than nothing offline. */
  supply: SupplyReport[];
  /**
   * Mapbox's pumps and ATMs along the route (R1.35d). null when Mapbox didn't
   * answer in full, missing in packs saved before; either way no "last fuel"
   * warning, since OSM alone misses real pumps.
   */
  mapbox?: RouteService[] | null;
  /** OSM grid cells that didn't answer, so the rider knows the save is partial. */
  missedCells: number;
  /** The route was longer than one save covers (see MAX_ROUTE_CELLS). */
  truncated: boolean;
}
