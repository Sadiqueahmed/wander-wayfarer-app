import { useState, useCallback, useMemo } from 'react';
import { detectPermitStates } from '@/components/northeast/PermitGate';
import type { Waypoint, RouteData, TripData, DayPlan, DEFAULT_TRIP_DATA } from '@/types';
import { DEFAULT_TRIP_DATA as DEFAULTS } from '@/types';

/* ------------------------------------------------------------------ */
/*  Core trip state + derived values                                   */
/* ------------------------------------------------------------------ */

export function useTripState() {
  const [tripData, setTripData] = useState<TripData>({ ...DEFAULTS });
  const [waypoints, setWaypoints] = useState<Waypoint[]>([]);
  const [routeData, setRouteData] = useState<RouteData>({});
  const [dayPlans, setDayPlans] = useState<DayPlan[]>([]);
  /** Recommended route + Mapbox alternatives, and which one is active. */
  const [routeOptions, setRouteOptions] = useState<RouteData[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);

  /* ---- derived values ------------------------------------------- */
  const permitStates = useMemo(() => {
    const names = waypoints.map(wp => wp.name + ' ' + (wp.address || ''));
    return detectPermitStates(names);
  }, [waypoints]);

  const isHillRoute = useMemo(() => {
    const hillKeywords = [
      'pass', 'valley', 'tawang', 'sela', 'shillong', 'cherrapunji', 'ziro',
      'kohima', 'aizawl', 'gangtok', 'darjeeling', 'sikkim', 'arunachal',
      'nagaland', 'meghalaya', 'mizoram', 'manipur', 'tripura',
    ];
    const routeText = waypoints
      .map(wp => wp.name.toLowerCase() + ' ' + (wp.address || '').toLowerCase())
      .join(' ');
    return hillKeywords.some(kw => routeText.includes(kw));
  }, [waypoints]);

  const adjustedDuration = useMemo(() => {
    if (!routeData.duration) return null;
    return isHillRoute ? routeData.duration * 1.5 : routeData.duration;
  }, [routeData.duration, isHillRoute]);

  const hasValidCoordinates = useCallback(
    (waypoint: Waypoint) => waypoint.lat !== 0 && waypoint.lng !== 0,
    [],
  );

  const unresolvedWaypoints = useMemo(
    () => waypoints.filter(wp => wp.name.trim() && !hasValidCoordinates(wp)),
    [waypoints, hasValidCoordinates],
  );

  const validWaypointCount = useMemo(
    () => waypoints.filter(hasValidCoordinates).length,
    [waypoints, hasValidCoordinates],
  );

  const canOptimizeRoute = useMemo(() => {
    const hasStart = waypoints.some(wp => wp.type === 'start' && hasValidCoordinates(wp));
    const hasEnd = waypoints.some(wp => wp.type === 'end' && hasValidCoordinates(wp));
    return unresolvedWaypoints.length === 0 && validWaypointCount >= 3 && hasStart && hasEnd;
  }, [waypoints, unresolvedWaypoints.length, validWaypointCount, hasValidCoordinates]);

  const calculateFuelCost = useCallback(() => {
    const totalDistance = routeData.distance || 0;
    if (!tripData.mileage || tripData.mileage <= 0) return 0;
    const fuelNeeded = totalDistance / tripData.mileage;
    return Math.round(fuelNeeded * tripData.fuelPrice);
  }, [routeData.distance, tripData.mileage, tripData.fuelPrice]);

  return {
    // State + setters
    tripData,
    setTripData,
    waypoints,
    setWaypoints,
    routeData,
    setRouteData,
    dayPlans,
    setDayPlans,
    routeOptions,
    setRouteOptions,
    selectedRouteIndex,
    setSelectedRouteIndex,

    // Derived values
    permitStates,
    isHillRoute,
    adjustedDuration,
    hasValidCoordinates,
    unresolvedWaypoints,
    validWaypointCount,
    canOptimizeRoute,
    calculateFuelCost,
  };
}

export type TripState = ReturnType<typeof useTripState>;
