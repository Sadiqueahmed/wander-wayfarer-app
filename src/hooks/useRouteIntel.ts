import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { RouteData, Waypoint } from "@/types";
import { projectOntoRoute } from "@/lib/geo/corridor";
import { isNightHalt } from "@/lib/geo/nightHalt";
import { fetchRouteProfile } from "@/lib/route-intel/elevation";
import { splitIntoDays } from "@/lib/route-intel/days";
import { assessAms } from "@/lib/route-intel/ams";
import { planDaylight, parseTripDate } from "@/lib/route-intel/daylight";
import { assessVehicle, asVehicleKind } from "@/lib/route-intel/vehicle";

/** Cheap, stable identity for a route's geometry. */
export function routeProfileKey(routeData: RouteData): string {
  const line = routeData.coordinates;
  if (!line || line.length < 2) return "none";
  const a = line[0];
  const b = line[line.length - 1];
  // Middle point distinguishes alternatives that share both ends and similar length.
  const m = line[Math.floor(line.length / 2)];
  return [line.length, a.lat, a.lng, m.lat, m.lng, b.lat, b.lng].map((n) => (typeof n === "number" ? n.toFixed(4) : n)).join(":") +
    `:${Math.round(routeData.distance ?? 0)}`;
}

/** Shared query options so every view of a route uses one cached elevation profile. */
export function routeProfileQuery(routeData: RouteData) {
  const line = routeData.coordinates;
  return {
    queryKey: ["route-profile", routeProfileKey(routeData)],
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchRouteProfile(line!, signal),
    enabled: !!line && line.length >= 2,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: 1,
  };
}

interface Args {
  routeData: RouteData;
  /** Hill-adjusted total driving minutes. */
  durationMin: number | null;
  waypoints: Waypoint[];
  /** Ids of intermediate stops the traveler marked as overnight. */
  overnightIds: Set<string>;
  startDate: string;
  vehicleType: string;
}

export function useRouteIntel({ routeData, durationMin, waypoints, overnightIds, startDate, vehicleType }: Args) {
  const line = routeData.coordinates;
  const hasRoute = !!line && line.length >= 2;

  const profileQuery = useQuery(routeProfileQuery(routeData));
  const profile = profileQuery.data;

  const result = useMemo(() => {
    if (!profile || profile.length < 2 || !durationMin || !line) return null;

    const haltKms = waypoints
      .filter((w) => w.type === "waypoint" && (overnightIds.has(w.id) || isNightHalt(w)))
      .filter((w) => !(w.lat === 0 && w.lng === 0))
      .map((w) => projectOntoRoute(w, line)?.alongKm)
      .filter((k): k is number => k != null);

    const days = splitIntoDays(profile, durationMin, haltKms);
    const date = parseTripDate(startDate);
    const daylight = planDaylight(days, date, line[0]);
    const months = Array.from(new Set(daylight.map((d) => d.date.getUTCMonth() + 1)));

    return {
      days,
      ams: assessAms(days, profile),
      daylight,
      vehicle: assessVehicle(asVehicleKind(vehicleType), profile, months),
      dateAssumed: !date,
      peakM: Math.max(...profile.map((p) => p.elevM)),
    };
  }, [profile, durationMin, line, waypoints, overnightIds, startDate, vehicleType]);

  return {
    hasRoute,
    profile,
    isLoading: profileQuery.isLoading,
    error: profileQuery.error,
    result,
  };
}
