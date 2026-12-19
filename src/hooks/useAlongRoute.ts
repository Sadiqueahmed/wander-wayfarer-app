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
import { FOOD_SPACING_KM, RADAR_SPACING_KM, lastFuelPumps, placesAlong, searchCenters, type AlongKind } from "@/lib/route-intel/along";
import { latestReports } from "@/lib/fuelCash";
import { useSupplyReports } from "@/hooks/useFuelCashSignal";
import { routeProfileKey, useRouteScarcity } from "@/hooks/useRouteIntel";
import { useHelpPoints } from "@/hooks/useHelpPoints";
import { sweep, type Progress } from "@/lib/route-intel/sweep";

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
  // Riders' "had fuel / out" and "gave cash / no cash" from the last 24 hours.
  const wantReports = hasRoute && (kinds.has("fuel") || kinds.has("atm"));
  const reports = useSupplyReports(wantReports);
  const latest = useMemo(() => latestReports(reports.data ?? []), [reports.data]);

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

  // The pump before each long stretch without fuel. Only sources that answered
  // in full count: a stretch nobody could check must not read as "no fuel".
  const osmComplete = !!radar.data && radar.data.failed === 0;
  const mapboxComplete = !!mapbox.services;
  const lastFuel = useMemo(() => {
    if (!hasRoute || !kinds.has("fuel") || radar.isLoading || mapbox.isLoading) return new Map<string, number>();
    if (!osmComplete && !mapboxComplete) return new Map<string, number>();
    const fuel = all.filter((p) => p.kind === "fuel" && (p.source === "osm" ? osmComplete : p.source === "mapbox" ? mapboxComplete : true));
    return lastFuelPumps(fuel, line!);
  }, [hasRoute, kinds, radar.isLoading, mapbox.isLoading, osmComplete, mapboxComplete, all, line]);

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

  return { hasRoute, places, counts, lastFuel, latest, isLoading, progress, partial, failed };
}
