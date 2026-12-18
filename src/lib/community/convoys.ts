/**
 * Ride to the festival: labels and helpers for convoys (steps 1–2), and
 * cafe rides (R1.45f).
 */

/** "1 convoy riding", "3 convoys riding", "2 convoys rode there". */
export function convoyCountLabel(n: number, verb: "riding" | "rode"): string {
  const noun = n === 1 ? "convoy" : "convoys";
  return verb === "riding" ? `${n} ${noun} riding` : `${n} ${noun} rode there`;
}

/**
 * How many convoys are heading to each festival, from a list of convoys that
 * haven't finished. Convoys not tied to a festival are left out.
 */
export function convoyCountsByFestival(convoys: { festival_id?: string | null }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of convoys) {
    if (c.festival_id) counts.set(c.festival_id, (counts.get(c.festival_id) ?? 0) + 1);
  }
  return counts;
}

/** Where a convoy rides to: a festival or a cafe (R1.45f), with the page to link. */
export interface ConvoyGoal {
  kind: "festival" | "cafe";
  name: string;
  to: string;
}

export function convoyGoal(c: {
  festival?: { slug: string; name: string; edition_year?: number | null } | null;
  cafe?: { slug: string; name: string } | null;
}): ConvoyGoal | null {
  if (c.cafe) return { kind: "cafe", name: c.cafe.name, to: `/explore/${c.cafe.slug}` };
  if (c.festival) return { kind: "festival", name: c.festival.name, to: `/festivals/${c.festival.slug}` };
  return null;
}

export interface RoutePoint {
  lat: number;
  lng: number;
}

/** The route snapshot set_convoy_route() saves on a convoy (20261203120000_convoy_plan.sql). */
export interface ConvoyRoute {
  from: string;
  to: string;
  distance_km: number | null;
  duration_min: number | null;
  summary: string | null;
  path: RoutePoint[];
  stops: (RoutePoint & { name: string })[];
}

const isPoint = (p: unknown): p is RoutePoint =>
  !!p && typeof (p as RoutePoint).lat === "number" && typeof (p as RoutePoint).lng === "number";

/** A convoy's `route` column as a typed route, or null when it's missing or malformed. */
export function readConvoyRoute(raw: unknown): ConvoyRoute | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const path = Array.isArray(r.path) ? r.path.filter(isPoint) : [];
  if (path.length < 2) return null;
  const stops = Array.isArray(r.stops)
    ? r.stops.filter((s): s is RoutePoint & { name: string } => isPoint(s) && typeof (s as { name?: unknown }).name === "string")
    : [];
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  return {
    from: typeof r.from === "string" ? r.from : "",
    to: typeof r.to === "string" ? r.to : "",
    distance_km: num(r.distance_km),
    duration_min: num(r.duration_min),
    summary: typeof r.summary === "string" && r.summary.trim() ? r.summary : null,
    path,
    stops,
  };
}

/** "342 km · about 9 h" (either part may be missing). */
export function routeFacts(route: Pick<ConvoyRoute, "distance_km" | "duration_min">): string {
  const parts: string[] = [];
  if (route.distance_km != null) parts.push(`${Math.round(route.distance_km)} km`);
  if (route.duration_min != null) {
    const h = Math.floor(route.duration_min / 60);
    const m = Math.round(route.duration_min % 60);
    parts.push(h > 0 ? `about ${h} h${m >= 30 && h < 5 ? " 30 min" : ""}` : `about ${m} min`);
  }
  return parts.join(" · ");
}

const fmt = (p: RoutePoint) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;

/** Google Maps directions along the convoy's route: navigation is a hand-off (master plan). */
export function routeDirectionsHref(route: ConvoyRoute): string {
  const origin = route.path[0];
  const destination = route.path[route.path.length - 1];
  // Named stops in between; Google takes at most 9 waypoints in a URL.
  const middle = route.stops.slice(1, -1).slice(0, 9);
  const q = new URLSearchParams({ api: "1", origin: fmt(origin), destination: fmt(destination), travelmode: "driving" });
  if (middle.length) q.set("waypoints", middle.map(fmt).join("|"));
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

/** Google Maps directions to the meeting point. */
export function meetingDirectionsHref(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

/** "Bikes and cars", "Bikes", "" from the vehicles array. */
export function vehiclesLabel(vehicles: readonly string[]): string {
  const bike = vehicles.includes("bike");
  const car = vehicles.includes("car");
  return bike && car ? "Bikes and cars" : bike ? "Bikes" : car ? "Cars" : "";
}

/** Step 3: an organiser can start the convoy's ride from this long before departure (same as start_convoy_ride). */
export const RIDE_OPENS_HOURS = 6;

export type RideWindow = "early" | "open" | "over";

/**
 * Whether the convoy's ride can start now. Matches start_convoy_ride: from 6 h
 * before departure until "back by", or a day after departure when there's none.
 */
export function rideWindow(e: { event_date: string; end_date: string | null }, now: Date = new Date()): RideWindow {
  const depart = new Date(e.event_date).getTime();
  const closes = e.end_date ? new Date(e.end_date).getTime() : depart + 86_400_000;
  const t = now.getTime();
  if (t < depart - RIDE_OPENS_HOURS * 3_600_000) return "early";
  return t > closes ? "over" : "open";
}

/** When an organiser can first start the ride. */
export function rideOpensAt(eventDate: string): Date {
  return new Date(new Date(eventDate).getTime() - RIDE_OPENS_HOURS * 3_600_000);
}

export interface ConvoyLive {
  id: string;
  startedAt: string;
  riders: number;
  joined: boolean;
}

/** convoy_live_ride()'s answer; null when no ride is on (or you're not going). */
export function readConvoyLive(raw: unknown): ConvoyLive | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string") return null;
  return {
    id: r.id,
    startedAt: typeof r.started_at === "string" ? r.started_at : "",
    riders: typeof r.riders === "number" ? r.riders : 0,
    joined: r.joined === true,
  };
}

/* ─── Step 4: after the ride ─── */

/** Riders can share photos from the ride until this many days after it ends (same as community_posts_ride_link). */
export const RIDE_SHARE_DAYS = 30;

export type ShareWindow = "early" | "open" | "closed";

/**
 * Whether a convoy's riders can post "From the ride" now: from when the ride
 * opens (6 h before departure) until 30 days after it ends (or after
 * departure, with no "back by").
 */
export function rideShareWindow(e: { event_date: string; end_date: string | null }, now: Date = new Date()): ShareWindow {
  const depart = new Date(e.event_date).getTime();
  const ends = e.end_date ? new Date(e.end_date).getTime() : depart;
  const t = now.getTime();
  if (t < depart - RIDE_OPENS_HOURS * 3_600_000) return "early";
  return t > ends + RIDE_SHARE_DAYS * 86_400_000 ? "closed" : "open";
}

/** A convoy's story can be written once its ride has opened (same as guard_story). */
export function canWriteRideStory(e: { event_date: string }, now: Date = new Date()): boolean {
  return now.getTime() >= rideOpensAt(e.event_date).getTime();
}

/** Whether someone rides with this convoy: they manage it or are going (same idea as is_convoy_rider). */
export function isConvoyRider(
  c: { creator_id: string; rsvps: readonly { user_id: string; status: string }[] },
  userId: string | null | undefined,
  canManage = false,
): boolean {
  if (!userId) return false;
  return canManage || c.creator_id === userId || c.rsvps.some((r) => r.user_id === userId && r.status === "going");
}

export interface RidePhoto {
  postId: string;
  url: string;
  authorId: string;
  authorName: string | null;
}

/** Photos from ride posts, newest post first, each post's photos in order. */
export function ridePhotos(
  posts: readonly {
    id: string;
    user_id: string;
    profile?: { full_name: string | null } | null;
    post_images?: readonly { image_url: string; display_order: number | null }[] | null;
  }[],
): RidePhoto[] {
  return posts.flatMap((p) =>
    [...(p.post_images ?? [])]
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
      .map((img) => ({ postId: p.id, url: img.image_url, authorId: p.user_id, authorName: p.profile?.full_name ?? null })),
  );
}
