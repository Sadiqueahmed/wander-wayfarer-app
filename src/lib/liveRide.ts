/**
 * Live ride, "Ride together" (P7.6a): where each rider is on the shared route
 * and what the group should know. Pure functions, so they're tested and work
 * from whatever positions the phone last received.
 *
 * Rules (agreed 2026-11-09):
 *  - Only each rider's latest position exists (plus when they last moved),
 *    so "stopped" comes from `moved_at`, not from a trail.
 *  - Every position has an age; with no signal, the group sees "last seen".
 */
import { simplifyToMax } from "@/lib/geo/simplify";
import { publicOrigin } from "@/lib/native/platform";
import { haversineKm, projectOntoRoute } from "@/lib/geo/corridor";
import type { LatLng } from "@/types";

export interface LivePosition {
  user_id: string;
  lat: number;
  lng: number;
  accuracy_m: number | null;
  recorded_at: string;
  moved_at: string;
  /** The phone's battery with this position (RR5a); null/absent when it didn't say. */
  battery_pct?: number | null;
  charging?: boolean | null;
}

export interface LiveStop {
  name: string;
  lat: number;
  lng: number;
}

/** No update for this long: "no signal". */
export const SIGNAL_LOST_MIN = 5;
/** Not moved 150 m for this long while still updating: "stopped". */
export const STOPPED_MIN = 10;
/** This far behind the rider in front of the group: a gap alert. */
export const GAP_KM = 5;
/**
 * Further than this from the route: off route, and "N km behind" isn't shown.
 * Was 5 km, which let a rider on a parallel road count as on the line (R2.0).
 */
export const OFF_ROUTE_KM = 1;
/** Below this and not charging: low battery (RR5a). */
export const LOW_BATTERY_PCT = 15;
/**
 * Still updating, but this long since the last update: patchy signal. Phones
 * send every 30 s (60 s stopped on a low battery), so 3 min is several misses.
 */
export const PATCHY_SIGNAL_MIN = 3;
/** Positions older than this aren't used to decide who leads. */
const LEADER_MAX_AGE_MIN = 30;

export type RiderStatus = "waiting" | "riding" | "stopped" | "no_signal";

export interface RiderState {
  userId: string;
  name: string;
  isMe: boolean;
  isOwner: boolean;
  isSweep: boolean;
  position: LivePosition | null;
  status: RiderStatus;
  /** Minutes since the last update; null with no position yet. */
  ageMin: number | null;
  /** Minutes since they last moved 150 m (only when stopped). */
  stoppedMin: number | null;
  /** Km from the start of the route; null when off route or no position. */
  alongKm: number | null;
  offRoute: boolean;
  /** Km behind the leader along the route; null when unknown. 0 for the leader. */
  behindKm: number | null;
  /** They have an SOS open right now (P7.6b). */
  sos: boolean;
}

export interface MemberInfo {
  userId: string;
  name: string;
}

const minutesSince = (iso: string, now: number) => Math.max(0, (now - Date.parse(iso)) / 60_000);

/** Everyone's state on the route, leader first, riders with no position last. */
export function riderStates(args: {
  members: readonly MemberInfo[];
  positions: readonly LivePosition[];
  route: readonly LatLng[];
  me: string | undefined;
  ownerId: string;
  sweepId: string | null;
  /** Riders with an open SOS. */
  sosIds?: ReadonlySet<string>;
  now?: number;
}): RiderState[] {
  const now = args.now ?? Date.now();
  const line = [...args.route];
  const byUser = new Map(args.positions.map((p) => [p.user_id, p]));

  const states: RiderState[] = args.members.map((m) => {
    const position = byUser.get(m.userId) ?? null;
    const base = {
      userId: m.userId,
      name: m.name,
      isMe: m.userId === args.me,
      isOwner: m.userId === args.ownerId,
      isSweep: m.userId === args.sweepId,
      position,
      sos: args.sosIds?.has(m.userId) ?? false,
    };
    if (!position) {
      return { ...base, status: "waiting", ageMin: null, stoppedMin: null, alongKm: null, offRoute: false, behindKm: null };
    }
    const ageMin = minutesSince(position.recorded_at, now);
    const sinceMove = minutesSince(position.moved_at, now);
    const status: RiderStatus = ageMin >= SIGNAL_LOST_MIN ? "no_signal" : sinceMove >= STOPPED_MIN ? "stopped" : "riding";
    const hit = line.length >= 2 ? projectOntoRoute(position, line) : null;
    const offRoute = !hit || hit.distanceKm > OFF_ROUTE_KM;
    return {
      ...base,
      status,
      ageMin,
      stoppedMin: status === "stopped" ? sinceMove : null,
      alongKm: offRoute ? null : hit!.alongKm,
      offRoute: Boolean(hit) && offRoute,
      behindKm: null,
    };
  });

  const leaderAlong = Math.max(
    -Infinity,
    ...states.filter((s) => s.alongKm !== null && (s.ageMin ?? Infinity) <= LEADER_MAX_AGE_MIN).map((s) => s.alongKm!),
  );
  for (const s of states) {
    if (s.alongKm !== null && Number.isFinite(leaderAlong)) s.behindKm = Math.max(0, leaderAlong - s.alongKm);
  }

  return states.sort((a, b) => {
    if (a.position === null || b.position === null) return Number(a.position === null) - Number(b.position === null);
    return (b.alongKm ?? -Infinity) - (a.alongKm ?? -Infinity);
  });
}

export type AlertTone = "danger" | "warning";

export interface GroupAlert {
  key: string;
  tone: AlertTone;
  text: string;
}

const whole = (n: number) => Math.round(n);

/** The battery a position carried, if the phone said. */
export const batteryOf = (p: LivePosition | null | undefined): number | null =>
  typeof p?.battery_pct === "number" && p.battery_pct >= 0 && p.battery_pct <= 100 ? Math.round(p.battery_pct) : null;

/** Under LOW_BATTERY_PCT and not on a charger. */
export function isLowBattery(p: LivePosition | null | undefined): boolean {
  const b = batteryOf(p);
  return b !== null && b < LOW_BATTERY_PCT && !p!.charging;
}

/**
 * The battery bit of a rider's line (RR5a): "battery 42%", "battery 42%,
 * charging", or "battery was 8%" once they've gone quiet (it's from their
 * last update, not now). Null when their phone doesn't say.
 */
export function batteryNote(r: Pick<RiderState, "position" | "status">): { text: string; low: boolean } | null {
  const b = batteryOf(r.position);
  if (b === null) return null;
  const low = isLowBattery(r.position);
  if (r.status === "no_signal") return { text: `battery was ${b}%`, low };
  return { text: `battery ${b}%${r.position!.charging ? ", charging" : ""}`, low };
}

/**
 * How fresh a sharing rider's position is, after "Riding" / "Stopped":
 * "patchy signal, seen 4 min ago" from PATCHY_SIGNAL_MIN, plain "last seen"
 * from a minute. Null when it's fresh, or for "waiting" and "no signal"
 * (those already say it).
 */
export function signalNote(r: Pick<RiderState, "status" | "ageMin">): string | null {
  if (r.status !== "riding" && r.status !== "stopped") return null;
  if (r.ageMin === null || r.ageMin < 1) return null;
  if (r.ageMin >= PATCHY_SIGNAL_MIN) return `patchy signal, seen ${durationText(r.ageMin)} ago`;
  return lastSeenText(r.ageMin).toLowerCase();
}

/** What the group should know right now, most serious first. Your own state isn't an alert. */
export function groupAlerts(states: readonly RiderState[]): GroupAlert[] {
  const alerts: Array<GroupAlert & { rank: number }> = [];
  for (const s of states) {
    if (s.sos && !s.isMe) {
      alerts.push({ key: `sos:${s.userId}`, tone: "danger", rank: -1, text: `${s.name} sent an SOS` });
    }
    if (s.isMe || !s.position) continue;
    // Hours of silence is a ride that's over for them, not an emergency to flag forever.
    if (s.status === "no_signal" && s.ageMin! < 12 * 60) {
      // A nearly flat phone is the likelier reason (RR5a): say so.
      const flat = isLowBattery(s.position) ? `, battery was ${batteryOf(s.position)}%` : "";
      alerts.push({ key: `signal:${s.userId}`, tone: "warning", rank: 2, text: `${s.name}: no signal for ${durationText(s.ageMin!)}${flat}` });
    } else if (s.status === "stopped") {
      alerts.push({ key: `stopped:${s.userId}`, tone: "warning", rank: 1, text: `${s.name} stopped ${durationText(s.stoppedMin!)} ago` });
    }
    if (s.status !== "no_signal" && isLowBattery(s.position)) {
      alerts.push({ key: `battery:${s.userId}`, tone: "warning", rank: 3, text: `${s.name}'s battery is at ${batteryOf(s.position)}%` });
    }
    if (!s.isSweep && s.status !== "no_signal" && s.behindKm !== null && s.behindKm >= GAP_KM) {
      alerts.push({ key: `gap:${s.userId}`, tone: "danger", rank: 0, text: `${s.name} is ${whole(s.behindKm)} km behind` });
    }
  }
  return alerts.sort((a, b) => a.rank - b.rank).map(({ rank: _rank, ...a }) => a);
}

/** Stopped this long before the group's phones get a push (the in-app alert comes at 10 min). */
export const STOPPED_PUSH_MIN = 15;
/** No signal this long before a push: many roads here drop signal for a few minutes. */
export const NO_SIGNAL_PUSH_MIN = 20;
/** Within this along the route (and 1 km in a straight line) of a regroup stop: reached it. */
export const REGROUP_REACHED_KM = 0.5;

/** An alert worth a push to the group's phones (P11.3); send-ride-alert checks it again. */
export interface PushAlert {
  /** Stable while it lasts: report it once. */
  key: string;
  kind: "gap" | "stopped" | "no_signal" | "regroup";
  /** The rider's user id, or the regroup stop's index. */
  subject: string;
  km?: number;
}

/**
 * The subset of alerts that go out as push, with stricter thresholds than the
 * in-app list, plus "I reached a regroup point". Any phone in the group may
 * report them; the server sends each once.
 */
export function pushAlerts(
  states: readonly RiderState[],
  regroup?: { stops: readonly LiveStop[]; regroupIdx: readonly number[]; route: readonly LatLng[] },
): PushAlert[] {
  const out: PushAlert[] = [];
  for (const s of states) {
    if (s.isMe || !s.position) continue;
    if (!s.isSweep && s.status !== "no_signal" && s.behindKm !== null && s.behindKm >= GAP_KM) {
      out.push({ key: `gap:${s.userId}`, kind: "gap", subject: s.userId, km: Math.round(s.behindKm * 10) / 10 });
    }
    if (s.status === "stopped" && s.stoppedMin! >= STOPPED_PUSH_MIN) {
      out.push({ key: `stopped:${s.userId}`, kind: "stopped", subject: s.userId });
    }
    if (s.status === "no_signal" && s.ageMin! >= NO_SIGNAL_PUSH_MIN && s.ageMin! < 12 * 60) {
      out.push({ key: `no_signal:${s.userId}`, kind: "no_signal", subject: s.userId });
    }
  }

  const me = states.find((s) => s.isMe);
  if (regroup && me?.position && me.alongKm !== null && me.status !== "no_signal" && regroup.route.length >= 2) {
    const line = [...regroup.route];
    for (const i of regroup.regroupIdx) {
      const stop = regroup.stops[i];
      if (!stop) continue;
      const hit = projectOntoRoute(stop, line);
      // The start isn't "reached": everyone is there before they set off.
      if (!hit || hit.alongKm < 1) continue;
      if (Math.abs(hit.alongKm - me.alongKm) <= REGROUP_REACHED_KM && haversineKm(me.position, stop) <= 1) {
        out.push({ key: `regroup:${i}`, kind: "regroup", subject: String(i) });
      }
    }
  }
  return out;
}

/** "4 min", "1 h 10 min". */
export function durationText(min: number): string {
  const m = Math.max(1, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** "Last seen 6 min ago" / "Just now". */
export function lastSeenText(ageMin: number | null): string {
  if (ageMin === null) return "Not sharing yet";
  if (ageMin < 1) return "Just now";
  return `Last seen ${durationText(ageMin)} ago`;
}

/** The next regroup point ahead of a rider, with its distance along the route. */
export function nextRegroup(
  stops: readonly LiveStop[],
  regroupIdx: readonly number[],
  route: readonly LatLng[],
  alongKm: number | null,
): { stop: LiveStop; km: number } | null {
  if (alongKm === null || route.length < 2) return null;
  const line = [...route];
  let best: { stop: LiveStop; km: number } | null = null;
  for (const i of regroupIdx) {
    const stop = stops[i];
    if (!stop) continue;
    const hit = projectOntoRoute(stop, line);
    if (!hit) continue;
    const km = hit.alongKm - alongKm;
    if (km > -0.5 && (!best || km < best.km)) best = { stop, km: Math.max(0, km) };
  }
  return best;
}

/** Whether a new fix is worth sending: every 30 s, or after 200 m. */
export const SEND_EVERY_MS = 30_000;
export const SEND_AFTER_KM = 0.2;

export function shouldSend(last: { at: number; lat: number; lng: number } | null, fix: LatLng, now: number): boolean {
  if (!last) return true;
  return now - last.at >= SEND_EVERY_MS || haversineKm(last, fix) >= SEND_AFTER_KM;
}

/* ─── R2.0: the route follows the leader ─── */

/** The leader this far from the line... */
export const REROUTE_OFF_KM = 0.3;
/** ...for this long: plan a new route for the group. */
export const REROUTE_AFTER_MS = 60_000;
/** At most one new route this often (the server allows one per 4 min). */
export const REROUTE_EVERY_MS = 5 * 60_000;
/** The leader sees the new route this long before it goes to the group, and can keep the old one. */
export const REROUTE_HOLD_MS = 30_000;
/** A fix less precise than this doesn't decide anything. */
const REROUTE_MAX_ACCURACY_M = 100;
/** Near the destination, going off the line is parking, not a new road. */
const REROUTE_NEAR_END_KM = 1;
/** The server takes at most this many points. */
export const MAX_ROUTE_POINTS = 400;

export interface RerouteWatch {
  /** When the leader went off the line (ms), or null while on it. */
  offSince: number | null;
  /** The leader chose to keep the old route: wait until they're back on the line. */
  kept: boolean;
  /**
   * The leader has been on the line at least once. Until then nothing happens:
   * starting the ride at home, 10 km from the route's start, isn't a detour.
   */
  joined: boolean;
}

export const NO_REROUTE: RerouteWatch = { offSince: null, kept: false, joined: false };

/**
 * Watches the leader's fixes against the group's line. `due` is true when
 * they've been on the line, then more than 300 m off it for a minute, the last
 * change was 5+ min ago, and they haven't chosen to keep the old route for
 * this detour.
 */
export function watchLeader(
  watch: RerouteWatch,
  fix: { lat: number; lng: number; accuracy: number },
  route: readonly LatLng[],
  lastChangeAt: number | null,
  now: number,
): { watch: RerouteWatch; due: boolean } {
  if (route.length < 2 || !(fix.accuracy <= REROUTE_MAX_ACCURACY_M)) return { watch, due: false };
  const hit = projectOntoRoute(fix, [...route]);
  if (!hit || hit.distanceKm <= REROUTE_OFF_KM) return { watch: { offSince: null, kept: false, joined: true }, due: false };
  if (!watch.joined || haversineKm(fix, route[route.length - 1]) <= REROUTE_NEAR_END_KM) {
    return { watch: { ...watch, offSince: null }, due: false };
  }
  const next = { ...watch, offSince: watch.offSince ?? now };
  const due =
    !next.kept &&
    now - next.offSince! >= REROUTE_AFTER_MS &&
    (lastChangeAt === null || now - lastChangeAt >= REROUTE_EVERY_MS);
  return { watch: next, due };
}

/* ─── R1.24: start the route from where the leader is ─── */

/**
 * How far the leader is from the group's line, when that's worth offering
 * "Start the route from here": more than OFF_ROUTE_KM away, with a good fix,
 * and not already at the destination. Null otherwise. The caller shows it
 * only until the leader first reaches the line (see `RerouteWatch.joined`).
 */
export function startGapKm(fix: { lat: number; lng: number; accuracy: number }, route: readonly LatLng[]): number | null {
  if (route.length < 2 || !(fix.accuracy <= REROUTE_MAX_ACCURACY_M)) return null;
  if (haversineKm(fix, route[route.length - 1]) <= REROUTE_NEAR_END_KM) return null;
  const hit = projectOntoRoute(fix, [...route]);
  if (!hit || hit.distanceKm <= OFF_ROUTE_KM) return null;
  return hit.distanceKm;
}

/** The route point closest to `p`: where a road from the leader joins the line. */
export function joinIndex(p: LatLng, route: readonly LatLng[]): number {
  let best = 0;
  let bestKm = Infinity;
  route.forEach((q, i) => {
    const km = haversineKm(p, q);
    if (km < bestKm) {
      best = i;
      bestKm = km;
    }
  });
  return best;
}

/** The road from the leader to the line, then the rest of the line from where it joins. */
export function routeFromHere(lead: readonly LatLng[], route: readonly LatLng[], join: number): LatLng[] {
  return thinRoute([...lead, ...route.slice(join + 1)]);
}

/** Every step-th point plus the last, rounded to ~1 m, so a route fits the server's limit. */
export function thinRoute(points: readonly LatLng[], max = MAX_ROUTE_POINTS): LatLng[] {
  // Shape-preserving (R1.48): keeps the bends, not every Nth point, so the line stays on the road.
  const round = (n: number) => Math.round(n * 1e5) / 1e5;
  return simplifyToMax(points, max).map((p) => ({ lat: round(p.lat), lng: round(p.lng) }));
}

/** A road line has at least this many points; the server refuses fewer (R2.3). */
export const ROAD_LINE_MIN_POINTS = 10;

/**
 * A "sketch": a route that is only its stops joined by straight lines, like
 * the old planner saved (start and end only). Drawn on a map it cuts across
 * hills and rivers, so it's re-planned along the road before anyone rides it.
 */
export function isSketchRoute(points: readonly unknown[] | null | undefined, stopCount = 0): boolean {
  const n = points?.length ?? 0;
  return n < ROAD_LINE_MIN_POINTS || n <= stopCount;
}

/** A trip's stops in riding order (start, stops, end), skipping unplaced ones. */
export function stopsInOrder<T extends { lat: number; lng: number; type?: string }>(waypoints: readonly T[]): T[] {
  const placed = waypoints.filter((w) => Number.isFinite(w.lat) && Number.isFinite(w.lng) && !(w.lat === 0 && w.lng === 0));
  const start = placed.filter((w) => w.type === "start");
  const end = placed.filter((w) => w.type === "end");
  const middle = placed.filter((w) => w.type !== "start" && w.type !== "end");
  return [...start, ...middle, ...end];
}

/** Google Maps directions to the end of the group's route: navigation is a hand-off. */
export function navigateHref(route: readonly LatLng[]): string | null {
  const end = route[route.length - 1];
  return end ? `https://www.google.com/maps/dir/?api=1&destination=${end.lat.toFixed(5)},${end.lng.toFixed(5)}&travelmode=driving` : null;
}

/** "14:05" in the phone's time. */
export const clockText = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** The invite link for a ride code. */
export const joinLink = (code: string, origin = publicOrigin()) =>
  `${origin}/ride/join/${code}`;

/** Join codes: 6 characters without look-alikes (no I, O, 0, 1). Mirrors live_rides.join_code. */
export const JOIN_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
export const normalizeCode = (s: string) => s.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

/** A rider-facing message for an error from the live ride functions. */
export function liveRideErrorMessage(error: unknown): string {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === "22023" || e?.code === "54000") return e.message ?? "Please check and try again.";
  if (e?.code === "42501") return e.message ?? "Please sign in again.";
  return "Couldn't reach the server. Check your signal and try again.";
}
