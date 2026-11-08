import type { useTripPlanner } from "@/hooks/useTripPlanner";

/** Everything the planner page shares with its pieces. */
export type Planner = ReturnType<typeof useTripPlanner>;

/** The three planner tabs, plus the map on tablets (where it isn't always on screen). */
export type PlannerTab = "route" | "days" | "budget" | "map";

/** Waypoints with real coordinates (an empty stop is 0,0). */
export const placedStops = (tp: Planner) => tp.waypoints.filter((wp) => wp.lat !== 0 && wp.lng !== 0);
