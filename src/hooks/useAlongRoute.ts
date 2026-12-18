/**
 * R1.35 "Along your route": the places for the map layer. Nothing is fetched
 * until the rider turns a chip on, and food (towns have hundreds of places)
 * only once Food is on. OSM is asked through osm-overpass at points along the
 * route, the same cached ~5 km grid Ride Mode uses; fuel and ATMs also reuse
 * Route intel's Mapbox search, so the two agree.
 */
import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { RouteData } from "@/types";
import { fetchOsmFood, fetchOsmPlaces, type FoodPlace, type OsmPlace } from "@/lib/osm";
import { FOOD_SPACING_KM, RADAR_SPACING_KM, placesAlong, searchCenters, type AlongKind } from "@/lib/route-intel/along";
import { routeProfileKey, useRouteScarcity } from "@/hooks/useRouteIntel";
import { useHelpPoints } from "@/hooks/useHelpPoints";

/** Searches in flight at once: kind to the public Overpass servers. */
const CONCURRENCY = 3;

interface Sweep<T> {
  items: T[];
  /** Search points that failed; their stretch of road may be missing places. */
  failed: number;
}

type Center = { lat: number; lng: number };

export interface Progress<T> {
  items: T[];
  /** Search points answered so far, of `total`. */
  done: number;
  total: number;
}

/** Wait before asking a busy Overpass again for the points it refused. */
const RETRY_AFTER_MS = 2_000;

/**
 * One search per point, a few at a time. A failed point doesn't sink the rest:
 * once the others are done, the failed ones are asked again, two at a time
 * (busy Overpass servers answer 502 under load and recover within seconds).
 * `onProgress` gets everything found so far after each answer, so pins show
 * up stretch by stretch instead of after the slowest one.
 */
export async function sweep<T>(
  centers: Center[],
  fetchOne: (c: Center, signal: AbortSignal) => Promise<T[]>,
  signal: AbortSignal,
  retryAfterMs = RETRY_AFTER_MS,
  onProgress?: (p: Progress<T>) => void,
): Promise<Sweep<T>> {
  let done = 0;
  const items: T[] = [];
  const run = async (list: Center[], concurrency: number): Promise<Center[]> => {
    const failed: Center[] = [];
    let next = 0;
    const worker = async () => {
      while (next < list.length) {
        const c = list[next++];
        try {
          items.push(...(await fetchOne(c, signal)));
          done++;
          onProgress?.({ items: [...items], done, total: centers.length });
        } catch (e) {
          if (signal.aborted) throw e;
          failed.push(c);
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, worker));
    return failed;
  };
  let failed = await run(centers, CONCURRENCY);
  if (failed.length > 0) {
    await new Promise((r) => setTimeout(r, retryAfterMs));
    if (signal.aborted) throw signal.reason ?? new DOMException("Aborted", "AbortError");
    failed = await run(failed, 2);
  }
  if (centers.length > 0 && failed.length === centers.length) throw new Error("OpenStreetMap isn't answering right now.");
  return { items, failed: failed.length };
}

export function useAlongRoute(routeData: RouteData, kinds: ReadonlySet<AlongKind>) {
  const line = routeData.coordinates;
  const hasRoute = !!line && line.length >= 2;
  const key = routeProfileKey(routeData);
  const wantRadar = hasRoute && (kinds.has("fuel") || kinds.has("atm") || kinds.has("help"));
  const wantFood = hasRoute && kinds.has("food");

  // What's in so far, while a sweep is still running (keyed by route, so a new route starts empty).
  const [liveRadar, setLiveRadar] = useState<{ key: string } & Progress<OsmPlace>>();
  const [liveFood, setLiveFood] = useState<{ key: string } & Progress<FoodPlace>>();
  const onRadar = useCallback((p: Progress<OsmPlace>) => setLiveRadar({ key, ...p }), [key]);
  const onFood = useCallback((p: Progress<FoodPlace>) => setLiveFood({ key, ...p }), [key]);

  const radar = useQuery({
    queryKey: ["along-route", "radar", key],
    queryFn: ({ signal }) => sweep(searchCenters(line!, RADAR_SPACING_KM), fetchOsmPlaces, signal, undefined, onRadar),
    enabled: wantRadar,
    staleTime: 6 * 60 * 60_000,
    gcTime: 30 * 60_000,
    retry: 1,
  });
  const food = useQuery({
    queryKey: ["along-route", "food", key],
    queryFn: ({ signal }) => sweep(searchCenters(line!, FOOD_SPACING_KM), fetchOsmFood, signal, undefined, onFood),
    enabled: wantFood,
    staleTime: 6 * 60 * 60_000,
    gcTime: 30 * 60_000,
    retry: 1,
  });
  // Route intel's Mapbox pumps and ATMs; cached, so free when Route intel already ran.
  const mapbox = useRouteScarcity(routeData, hasRoute && (kinds.has("fuel") || kinds.has("atm")));
  const helpPoints = useHelpPoints();

  const all = useMemo(
    () =>
      hasRoute
        ? placesAlong(line!, {
            helpPoints: helpPoints.data,
            mapbox: mapbox.services ?? undefined,
            osm: radar.data?.items ?? (liveRadar?.key === key ? liveRadar.items : undefined),
            food: food.data?.items ?? (liveFood?.key === key ? liveFood.items : undefined),
          })
        : [],
    [hasRoute, line, key, helpPoints.data, mapbox.services, radar.data, food.data, liveRadar, liveFood],
  );
  const places = useMemo(() => all.filter((p) => kinds.has(p.kind)), [all, kinds]);
  const counts = useMemo(() => {
    const c: Record<AlongKind, number> = { fuel: 0, food: 0, atm: 0, help: 0 };
    for (const p of all) c[p.kind]++;
    return c;
  }, [all]);

  const isLoading = (wantRadar && radar.isLoading) || (wantFood && food.isLoading) || mapbox.isLoading;
  // A whole source down, or some stretches unanswered: say the list may be short.
  const partial =
    (wantRadar && (!!radar.error || (radar.data?.failed ?? 0) > 0)) ||
    (wantFood && (!!food.error || (food.data?.failed ?? 0) > 0)) ||
    !!mapbox.error;
  const failed = (!wantRadar || !!radar.error) && (!wantFood || !!food.error) && places.length === 0 && (wantRadar || wantFood);

  // "3 of 11 stretches" while the OSM sweeps run.
  const progress = (() => {
    let done = 0, total = 0;
    if (wantRadar && radar.isLoading) {
      total += searchCenters(line!, RADAR_SPACING_KM).length;
      done += liveRadar?.key === key ? liveRadar.done : 0;
    }
    if (wantFood && food.isLoading) {
      total += searchCenters(line!, FOOD_SPACING_KM).length;
      done += liveFood?.key === key ? liveFood.done : 0;
    }
    return total > 0 ? { done, total } : null;
  })();

  return { hasRoute, places, counts, isLoading, progress, partial, failed };
}
