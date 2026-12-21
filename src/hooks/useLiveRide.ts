/**
 * Live ride data (P7.6a, "Ride together"): the rider's current ride, its
 * members and their latest positions, the start/join/leave/end actions, and
 * the sender that shares this rider's newest position.
 *
 * Positions arrive through RealtimeProvider (one app-wide channel, patched
 * into ["live-ride-positions", id]) with polling as a backup. Only the newest
 * fix is ever sent: after a signal gap the group gets where you are now, not
 * a backlog of where you were.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { clearLiveRide, markLiveRide } from "@/lib/native/launchRoute";
import type { Json } from "@/integrations/supabase/types";
import type { Fix } from "@/lib/ride";
import { isNative } from "@/lib/native/platform";
import { noteSent } from "@/lib/native/rideLocation";
import { getPower } from "@/lib/native/phonePower";
import {
  isSketchRoute,
  joinIndex,
  NO_REROUTE,
  REROUTE_OFF_KM,
  REROUTE_HOLD_MS,
  routeFromHere,
  SEND_EVERY_MS,
  startGapKm,
  shouldSend,
  stopsInOrder,
  thinRoute,
  watchLeader,
  type LivePosition,
  type LiveStop,
  type MemberInfo,
  type PushAlert,
} from "@/lib/liveRide";
import { getRouteOptions } from "@/lib/mapbox/directions";
import { ensureTripRoadLine, planRoadLine } from "@/lib/routeRepair";
import { projectOntoRoute } from "@/lib/geo/corridor";
import { insertStop, placeKey, StopError } from "@/lib/rideStops";
import type { LatLng } from "@/types";
import { track } from "@/lib/telemetry/analytics";

export interface LiveRide {
  id: string;
  ownerId: string;
  title: string;
  joinCode: string;
  /** The convoy this ride belongs to (Ride to the festival, step 3), if any. */
  eventId: string | null;
  route: LatLng[];
  stops: LiveStop[];
  regroupStops: number[];
  sweepUserId: string | null;
  startedAt: string;
  /** Bumped each time the leader's app shares a new route (R2.0). */
  routeVersion: number;
  /** When the route last changed, and the line before it (shown greyed out). */
  routeChangedAt: string | null;
  previousRoute: LatLng[];
  /** Where a ride without a trip is going (R1.57a), if the rider said. */
  destination: LiveStop | null;
  /** "Arrive by" (R1.57a), if the rider set one. */
  expectedAt: string | null;
}

export const liveKeys = {
  current: (userId: string | undefined) => ["live-ride", "current", userId] as const,
  ride: (id: string | null) => ["live-ride", id] as const,
  members: (id: string | null) => ["live-ride", id, "members"] as const,
  arrivals: (id: string | null) => ["live-ride", id, "arrivals"] as const,
  positions: (id: string | null) => ["live-ride-positions", id] as const,
  trips: (userId: string | undefined) => ["live-ride", "trips", userId] as const,
};

const asPoints = (v: unknown): LatLng[] =>
  Array.isArray(v)
    ? v.filter((p) => typeof p?.lat === "number" && typeof p?.lng === "number").map((p) => ({ lat: p.lat, lng: p.lng }))
    : [];

const asStops = (v: unknown): LiveStop[] =>
  Array.isArray(v)
    ? v
        .filter((p) => typeof p?.lat === "number" && typeof p?.lng === "number")
        .map((p) => ({ name: String(p.name ?? "Stop"), lat: p.lat, lng: p.lng }))
    : [];

/** The id of the live ride this rider is in, if any. */
export function useCurrentLiveRideId(userId: string | undefined) {
  return useQuery({
    queryKey: liveKeys.current(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase.rpc("my_active_live_ride");
      if (error) throw error;
      // Only a real id counts: anything else (e.g. {}) must not open Ride Mode.
      const id = typeof data === "string" && data ? data : null;
      // RR13: remembered so the app can open on Ride Mode with no signal.
      if (id) markLiveRide(id);
      else clearLiveRide();
      return id;
    },
    staleTime: 60_000,
  });
}

export function useLiveRide(id: string | null) {
  return useQuery({
    queryKey: liveKeys.ride(id),
    enabled: Boolean(id),
    queryFn: async (): Promise<LiveRide | null> => {
      const { data, error } = await supabase
        .from("live_rides")
        // "*", not a list: destination and expected_at (R1.57a) only exist once that migration is
        // applied, and naming a missing column would fail the whole ride.
        .select("*")
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      if (!data || data.status !== "active") return null;
      return {
        id: data.id,
        ownerId: data.owner_id,
        title: data.title,
        joinCode: data.join_code,
        eventId: data.event_id ?? null,
        route: asPoints(data.route),
        stops: asStops(data.stops),
        regroupStops: data.regroup_stops ?? [],
        sweepUserId: data.sweep_user_id,
        startedAt: data.started_at,
        routeVersion: data.route_version ?? 1,
        routeChangedAt: data.route_changed_at ?? null,
        previousRoute: asPoints(data.previous_route),
        destination: asStops(data.destination ? [data.destination] : [])[0] ?? null,
        expectedAt: data.expected_at ?? null,
      };
    },
    staleTime: 60_000,
  });
}

/** Members with their display names. */
export function useLiveMembers(id: string | null) {
  return useQuery({
    queryKey: liveKeys.members(id),
    enabled: Boolean(id),
    queryFn: async (): Promise<MemberInfo[]> => {
      const { data, error } = await supabase.from("live_ride_members").select("user_id, joined_at").eq("ride_id", id!);
      if (error) throw error;
      const ids = (data ?? []).map((m) => m.user_id);
      if (ids.length === 0) return [];
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", ids);
      const names = new Map((profiles ?? []).map((p) => [p.user_id, p.full_name?.trim()]));
      return (data ?? []).map((m) => ({ userId: m.user_id, name: names.get(m.user_id) || "A rider" }));
    },
    staleTime: 60_000,
    // Backup for a missed realtime update (riders joining or leaving).
    refetchInterval: 2 * 60_000,
  });
}

const POSITION_COLUMNS = "user_id, lat, lng, accuracy_m, recorded_at, moved_at";

/**
 * False once the server turns out not to have RR5a's battery columns and
 * arguments yet (the app can be installed before the migration is applied).
 */
let batteryServer = true;
const isMissingBatteryArgs = (e: { code?: string; message?: string }) =>
  e.code === "PGRST202" || e.code === "42703" || e.code === "PGRST204" || /battery|charging/.test(e.message ?? "");

export function useLivePositions(id: string | null) {
  return useQuery({
    queryKey: liveKeys.positions(id),
    enabled: Boolean(id),
    queryFn: async (): Promise<LivePosition[]> => {
      const run = (columns: string) => supabase.from("live_positions").select(columns).eq("ride_id", id!);
      let { data, error } = await run(batteryServer ? `${POSITION_COLUMNS}, battery_pct, charging` : POSITION_COLUMNS);
      // Before RR5a's migration there are no battery columns.
      if (error && batteryServer && isMissingBatteryArgs(error)) {
        batteryServer = false;
        ({ data, error } = await run(POSITION_COLUMNS));
      }
      if (error) throw error;
      return (data ?? []) as unknown as LivePosition[];
    },
    // Realtime patches this; polling covers a dropped channel.
    refetchInterval: 45_000,
    staleTime: 15_000,
  });
}

/** The rider's saved trips that have a route, to start a ride from. */
export function useRideableTrips(userId: string | undefined) {
  return useQuery({
    queryKey: liveKeys.trips(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      // Plain string select: the JSON path keeps the big trip_data out of the response.
      const columns: string = "id, title, start_location, end_location, updated_at, distance:trip_data->routeData->distance, duration:trip_data->routeData->duration";
      const { data, error } = await supabase
        .from("trips")
        .select(columns)
        .eq("user_id", userId!)
        .order("updated_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      const rows = (data ?? []) as unknown as Array<{
        id: string;
        title: string;
        start_location: string;
        end_location: string;
        distance: unknown;
        duration: unknown;
      }>;
      return rows
        .filter((t) => typeof t.distance === "number" && t.distance > 0)
        .map((t) => ({ ...t, duration: typeof t.duration === "number" ? t.duration : null }));
    },
    staleTime: 5 * 60_000,
  });
}

function useRefreshLive() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["live-ride"] });
    void qc.invalidateQueries({ queryKey: ["live-ride-positions"] });
  };
}

export interface BeginRideInput {
  /** A saved trip with a route; none for a ride without a planned trip. */
  tripId?: string | null;
  title?: string;
  dest?: { name: string; lat: number; lng: number } | null;
  /** "Arrive by", for the safe arrival check (R1.57c). */
  expectedAt?: Date | null;
}

/** The server function wasn't found: the R1.57a migration isn't applied yet. */
const isMissingFunction = (e: unknown) => (e as { code?: string } | null)?.code === "PGRST202";

/**
 * Start my ride (R1.57a): with or without a trip, with a destination and an
 * "arrive by". Until `begin_ride` exists on the server, a trip ride falls back
 * to `start_live_ride`, and a ride without a trip says it isn't ready yet.
 */
export function useBeginRide() {
  const refresh = useRefreshLive();
  return useMutation({
    mutationFn: async ({ tripId, title, dest, expectedAt }: BeginRideInput) => {
      // An old trip saved as start → end only is re-planned along the road first (R2.3).
      if (tripId) await ensureTripRoadLine(tripId);
      const { data, error } = await supabase.rpc("begin_ride", {
        p_trip_id: tripId ?? undefined,
        p_title: title,
        p_dest: dest ? { name: dest.name, lat: dest.lat, lng: dest.lng } : undefined,
        p_expected_at: expectedAt ? expectedAt.toISOString() : undefined,
      });
      if (error && isMissingFunction(error)) {
        if (!tripId) {
          throw Object.assign(new Error("Riding without a trip isn't switched on yet. Pick a saved trip for now."), { code: "22023" });
        }
        const old = await supabase.rpc("start_live_ride", { p_trip_id: tripId, p_title: title });
        if (old.error) throw old.error;
        track("ride_started", { role: "leader" });
        return old.data as { id: string; join_code: string };
      }
      if (error) throw error;
      track("ride_started", { role: "leader" });
      return data as { id: string; join_code: string };
    },
    onSuccess: refresh,
  });
}

export function useJoinLiveRide() {
  const refresh = useRefreshLive();
  return useMutation({
    mutationFn: async (code: string) => {
      const { data, error } = await supabase.rpc("join_live_ride", { p_code: code });
      if (error) throw error;
      track("ride_started", { role: "member" });
      return data as string;
    },
    onSuccess: refresh,
  });
}

export interface LiveArrival {
  userId: string;
  name: string;
  place: string | null;
  at: string;
}

/**
 * Who in the ride has arrived safe (R1.57c). Under "live-ride", so a rider
 * leaving or the ride changing (realtime) refetches it; polled as a backup.
 * Empty until the R1.57c migration is on the server.
 */
export function useLiveArrivals(id: string | null) {
  return useQuery({
    queryKey: liveKeys.arrivals(id),
    enabled: Boolean(id),
    queryFn: async (): Promise<LiveArrival[]> => {
      const { data, error } = await supabase.from("live_arrivals").select("user_id, place, arrived_at").eq("ride_id", id!);
      // No table yet (PGRST205 / 42P01): nobody has arrived.
      if (error) {
        const code = (error as { code?: string }).code;
        if (code === "PGRST205" || code === "42P01") return [];
        throw error;
      }
      const rows = data ?? [];
      if (rows.length === 0) return [];
      // Riders who arrived have left the ride, so their names come from profiles.
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", rows.map((a) => a.user_id));
      const names = new Map((profiles ?? []).map((p) => [p.user_id, p.full_name?.trim()]));
      return rows.map((a) => ({ userId: a.user_id, name: names.get(a.user_id) || "A rider", place: a.place, at: a.arrived_at }));
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

/**
 * "I've arrived safe" (R1.57c): family's watch page says so, the group sees
 * it. A rider leaves the ride; the leader stays while others are still riding,
 * and the ride ends once everyone's in. Until the server has `arrive_safe`,
 * it ends or leaves as before (`fallback`: family weren't told).
 */
export function useArriveSafe() {
  const refresh = useRefreshLive();
  return useMutation({
    mutationFn: async ({ id, place, isOwner }: { id: string; place: string | null; isOwner: boolean }) => {
      const { data, error } = await supabase.rpc("arrive_safe", { p_ride: id, p_place: place ?? undefined });
      if (error && isMissingFunction(error)) {
        const old = isOwner
          ? await supabase.rpc("end_live_ride", { p_ride: id })
          : await supabase.rpc("leave_live_ride", { p_ride: id });
        if (old.error) throw old.error;
        track("ride_arrived", { fallback: true });
        return { ended: true, fallback: true };
      }
      if (error) throw error;
      track("ride_arrived", { fallback: false });
      const d = data as { ended?: boolean } | null;
      return { ended: d?.ended === true, fallback: false };
    },
    onSuccess: refresh,
  });
}

export function useLeaveLiveRide() {
  const refresh = useRefreshLive();
  return useMutation({
    mutationFn: async ({ id, end }: { id: string; end: boolean }) => {
      const { error } = end
        ? await supabase.rpc("end_live_ride", { p_ride: id })
        : await supabase.rpc("leave_live_ride", { p_ride: id });
      if (error) throw error;
    },
    onSuccess: refresh,
  });
}

/** Owner settings: the sweep rider and which stops are regroup points. */
export function useUpdateLiveRide(id: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: { sweep_user_id?: string | null; regroup_stops?: number[] }) => {
      const { error } = await supabase.from("live_rides").update(patch).eq("id", id!);
      if (error) throw error;
    },
    // Show the change at once (signal can be slow); roll back if the server says no.
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: liveKeys.ride(id) });
      const before = qc.getQueryData<LiveRide | null>(liveKeys.ride(id));
      if (before) {
        qc.setQueryData<LiveRide | null>(liveKeys.ride(id), {
          ...before,
          ...(patch.sweep_user_id !== undefined ? { sweepUserId: patch.sweep_user_id } : {}),
          ...(patch.regroup_stops !== undefined ? { regroupStops: patch.regroup_stops } : {}),
        });
      }
      return { before };
    },
    onError: (_e, _patch, ctx) => {
      if (ctx?.before !== undefined) qc.setQueryData(liveKeys.ride(id), ctx.before);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: liveKeys.ride(id) }),
  });
}

/**
 * Shares this rider's position while the ride is on and the screen is open:
 * every 30 s or 200 m, and at once when signal comes back. Fails quietly:
 * the next try goes out with the newest fix.
 *
 * Phones often stop reporting GPS while you're standing still, so a 30 s
 * heartbeat re-sends the last fix as "still here, now". Without it a rider
 * stopped at a dhaba would show "no signal" to the group. `tracking` is false
 * when the GPS is failing; then nothing is re-sent, so the age stays honest.
 *
 * If the server says this rider is no longer in the ride (it ended, or they
 * were taken off it while the screen was off and realtime missed it), the
 * ride is reloaded at once, so the phone stops sharing in the background.
 *
 * Returns when a position last reached the group (RR4: Ride Mode warns when
 * that's 5 min ago with signal; in the app the background service is told
 * too, so it can warn with the screen off). The ride's start counts.
 */
export function useLivePublisher(rideId: string | null, fix: Fix | null, online: boolean, tracking = true): number | null {
  const refresh = useRefreshLive();
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const last = useRef<{ at: number; lat: number; lng: number } | null>(null);
  const sending = useRef(false);
  const [lastOkAt, setLastOkAt] = useState<number | null>(null);
  const latest = useRef({ rideId, fix, online, tracking });
  latest.current = { rideId, fix, online, tracking };

  const send = useRef(async (force: boolean) => {
    const { rideId: id, fix: f, online: on } = latest.current;
    if (!id || !f || !on || sending.current) return;
    const now = Date.now();
    if (!force && !shouldSend(last.current, f, now)) return;
    sending.current = true;
    try {
      const base = {
        p_ride: id,
        p_lat: f.lat,
        p_lng: f.lng,
        p_accuracy: Math.round(f.accuracy),
        // A heartbeat vouches for the last fix now; a fresh fix keeps its own time.
        p_recorded_at: new Date(force ? now : f.t).toISOString(),
      };
      // The phone's battery right now (RR5a), when it can say.
      const power = getPower();
      const withBattery = power.level !== null && batteryServer;
      let { error } = await supabase.rpc(
        "update_live_position",
        withBattery ? { ...base, p_battery: power.level, p_charging: power.charging } : base,
      );
      // A server without RR5a's migration doesn't know the battery arguments: send without them from now on.
      if (error && withBattery && isMissingBatteryArgs(error)) {
        batteryServer = false;
        ({ error } = await supabase.rpc("update_live_position", base));
      }
      if (!error) {
        last.current = { at: now, lat: f.lat, lng: f.lng };
        setLastOkAt(now);
        if (isNative()) noteSent();
      }
      else if (error.code === "42501") refreshRef.current();
    } catch {
      // No signal: the next try goes out with the newest fix.
    } finally {
      sending.current = false;
    }
  });

  useEffect(() => {
    last.current = null;
    setLastOkAt(rideId ? Date.now() : null);
  }, [rideId]);

  // A new fix: send if it's been 30 s or 200 m.
  useEffect(() => {
    void send.current(false);
  }, [rideId, fix]);

  // Back online: send the newest position at once (not a backlog).
  useEffect(() => {
    if (online) void send.current(true);
  }, [online]);

  // Heartbeat while the GPS is working.
  useEffect(() => {
    if (!rideId) return;
    const t = setInterval(() => {
      const { tracking: ok } = latest.current;
      if (ok && last.current && Date.now() - last.current.at >= SEND_EVERY_MS) void send.current(true);
    }, 10_000);
    return () => clearInterval(t);
  }, [rideId]);

  return lastOkAt;
}

/**
 * Reports the group's push alerts (P11.3) to send-ride-alert, each once while
 * it lasts. Every phone in the group may report the same one; the server sends
 * it once and checks it against the database. A report that didn't get through
 * (no signal) is tried again on the next update.
 */
export function useRideAlertReporter(rideId: string | null, alerts: readonly PushAlert[], online: boolean) {
  const reported = useRef(new Set<string>());

  useEffect(() => {
    reported.current.clear();
  }, [rideId]);

  useEffect(() => {
    if (!rideId) return;
    // Gone and back later is a new alert (the server's cooldown stops repeats).
    const current = new Set(alerts.map((a) => a.key));
    for (const k of [...reported.current]) if (!current.has(k)) reported.current.delete(k);
    if (!online) return;
    for (const a of alerts) {
      if (reported.current.has(a.key)) continue;
      reported.current.add(a.key);
      void supabase.functions
        .invoke("send-ride-alert", { body: { ride_id: rideId, kind: a.kind, subject: a.subject, km: a.km } })
        .then(({ error }) => {
          // Only a failed request is retried; the server saying "no" is final.
          if (error && error.name === "FunctionsFetchError") reported.current.delete(a.key);
        })
        .catch(() => reported.current.delete(a.key));
    }
  }, [rideId, alerts, online]);
}

/** Sends the leader's new line to the group, and the "The lead changed the route" push. */
async function shareRoute(rideId: string, route: LatLng[], version: number) {
  const { data, error } = await supabase.rpc("update_live_ride_route", {
    p_ride: rideId,
    p_route: route as unknown as Json,
    p_version: version,
  });
  if (error) throw error;
  // The group's phones get a push; the server checks it and sends it once.
  void supabase.functions
    .invoke("send-ride-alert", { body: { ride_id: rideId, kind: "route_changed", subject: String(data) } })
    .catch(() => undefined);
}

/** A new route the leader's app has planned and holds for 30 s before the group gets it. */
export interface PendingRoute {
  route: LatLng[];
  /** The ride's route version it replaces. */
  version: number;
  /** When it goes out (ms). */
  sendAt: number;
}

/**
 * R2.0, on the leader's phone only: when the leader has been off the group's
 * line for a minute, plan a new route from where they are to the destination
 * (Mapbox, at most once every 5 min) and, after 30 s, share it with the group
 * and push "The lead changed the route". In those 30 s the leader can keep the
 * old route (a fuel stop, a wrong turn); coming back to the line also cancels it.
 * Google Maps still navigates; this only keeps the group's line truthful.
 */
export function useLeaderReroute(ride: LiveRide | null | undefined, fix: Fix | null, online: boolean, isLeader: boolean) {
  const qc = useQueryClient();
  const watch = useRef(NO_REROUTE);
  const lastTry = useRef<number | null>(null);
  const planning = useRef(false);
  const [pending, setPending] = useState<PendingRoute | null>(null);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const rideId = ride?.id ?? null;

  useEffect(() => {
    watch.current = NO_REROUTE;
    lastTry.current = null;
    setPending(null);
  }, [rideId]);

  useEffect(() => {
    // A straight-line route is repaired by useRepairSketchRoute, not rerouted from here.
    if (!ride || !isLeader || !fix || isSketchRoute(ride.route)) return;
    const now = Date.now();
    const changedAt = ride.routeChangedAt ? Date.parse(ride.routeChangedAt) : null;
    const last = Math.max(changedAt ?? -Infinity, lastTry.current ?? -Infinity);
    const { watch: next, due } = watchLeader(watch.current, fix, ride.route, Number.isFinite(last) ? last : null, now);
    watch.current = next;
    // Back on the line while a new route waits: it was a short detour, keep the old one.
    if (pending && next.offSince === null && next.joined) {
      setPending(null);
      return;
    }
    if (!due || !online || pending || planning.current) return;
    lastTry.current = now;
    planning.current = true;
    const end = ride.route[ride.route.length - 1];
    const version = ride.routeVersion;
    void getRouteOptions([
      [fix.lng, fix.lat],
      [end.lng, end.lat],
    ])
      .then((routes) => {
        const best = routes[0]?.coordinates ?? [];
        if (best.length >= 2) setPending({ route: thinRoute(best), version, sendAt: Date.now() + REROUTE_HOLD_MS });
      })
      .finally(() => {
        planning.current = false;
      });
  }, [ride, isLeader, fix, online, pending]);

  const share = useCallback(async () => {
    if (!pending || !rideId || sharing) return;
    setSharing(true);
    setError(null);
    try {
      await shareRoute(rideId, pending.route, pending.version);
      track("ride_rerouted", {});
      void qc.invalidateQueries({ queryKey: liveKeys.ride(rideId) });
    } catch (e) {
      setError(e);
    } finally {
      setPending(null);
      setSharing(false);
    }
  }, [pending, rideId, sharing, qc]);

  /** Keep the group's route for this detour; nothing more until the leader is back on the line. */
  const keepOld = useCallback(() => {
    watch.current = { ...watch.current, kept: true, offSince: null };
    setPending(null);
  }, []);

  // Goes out on its own after the hold, if there's signal; otherwise it's dropped and planned again later.
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => {
      if (online) void share();
      else setPending(null);
    }, Math.max(0, pending.sendAt - Date.now()));
    return () => clearTimeout(t);
  }, [pending, online, share]);

  return { pending, sharing, error, share, keepOld };
}

/**
 * R2.3, on the leader's phone: a ride started from an old trip may still have
 * a straight line for a route. Plan the road through its stops once and send
 * it; it isn't a route change, so the group gets no alert.
 */
export function useRepairSketchRoute(ride: LiveRide | null | undefined, isLeader: boolean, online: boolean) {
  const qc = useQueryClient();
  const tried = useRef<string | null>(null);
  const rideId = ride?.id ?? null;
  const sketch = !!ride && ride.route.length >= 2 && isSketchRoute(ride.route);

  useEffect(() => {
    if (!ride || !rideId || !isLeader || !online || !sketch || tried.current === rideId) return;
    tried.current = rideId;
    const stops = stopsInOrder(ride.stops);
    const through = stops.length >= 2 ? stops : ride.route;
    void planRoadLine(through)
      .then(async (road) => {
        if (!road?.coordinates) return;
        const { error } = await supabase.rpc("repair_live_ride_route", {
          p_ride: rideId,
          p_route: thinRoute(road.coordinates) as unknown as Json,
        });
        if (error) throw error;
        void qc.invalidateQueries({ queryKey: liveKeys.ride(rideId) });
      })
      .catch((e) => {
        console.warn("[RideTogether] Couldn't repair the straight-line route:", e);
        tried.current = null; // Try again on the next change (signal back, refetch).
      });
  }, [ride, rideId, isLeader, online, sketch, qc]);
}

/**
 * R2.4, the leader: add a pump or dhaba to the group's route. The place goes
 * in where it falls on the line, the road is planned through every stop, and
 * the group gets "The lead added a stop".
 */
export function useAddRideStop(ride: LiveRide | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (place: LiveStop) => {
      if (!ride) throw new StopError("You're not in a ride.");
      const next = insertStop(ride.stops, ride.regroupStops, ride.route, place);
      const road = await planRoadLine(next.stops);
      if (!road?.coordinates) throw new StopError("Couldn't plan the road through that stop. Check your signal and try again.");
      const { data, error } = await supabase.rpc("add_live_ride_stop", {
        p_ride: ride.id,
        p_version: ride.routeVersion,
        p_route: thinRoute(road.coordinates) as unknown as Json,
        p_stops: next.stops as unknown as Json,
        p_regroup: next.regroup,
      });
      if (error) throw error;
      track("ride_stop_added", {});
      void supabase.functions
        .invoke("send-ride-alert", { body: { ride_id: ride.id, kind: "stop_added", subject: String(data), stop: next.index } })
        .catch(() => undefined);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: liveKeys.ride(ride?.id ?? null) }),
  });
}

/** R2.4, a rider who isn't leading: ask the leader to add this place (a push to the leader only). */
export function useSuggestRideStop(rideId: string | null) {
  return useMutation({
    mutationFn: async (place: LatLng) => {
      if (!rideId) throw new StopError("You're not in a ride.");
      const { data, error } = await supabase.functions.invoke("send-ride-alert", {
        body: { ride_id: rideId, kind: "stop_suggested", subject: placeKey(place) },
      });
      if (error) throw new StopError("Couldn't reach your lead. Share your position first (Ride Mode open with signal), then try again.");
      track("ride_stop_suggested", {});
      return data as { sent?: number; duplicate?: boolean };
    },
  });
}

/**
 * R1.24, on the leader's phone only: the ride's line is the trip as planned,
 * from its saved start. A leader who starts the ride somewhere else (home, a
 * hotel) is offered once, until they first reach the line: "Start the route
 * from here". Yes plans the road from where they are to the nearest point of
 * the line and shares that plus the rest of the line with the group. The R2.0
 * reroute doesn't cover this: it waits until the leader has been on the line.
 */
export function useStartFromHere(ride: LiveRide | null | undefined, fix: Fix | null, isLeader: boolean) {
  const qc = useQueryClient();
  const [joinedRide, setJoinedRide] = useState<string | null>(null);
  const [dismissedRide, setDismissedRide] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const rideId = ride?.id ?? null;

  const usable = Boolean(ride && isLeader && fix && !isSketchRoute(ride.route));
  const onLine =
    usable && fix!.accuracy <= 100 && (projectOntoRoute(fix!, [...ride!.route])?.distanceKm ?? Infinity) <= REROUTE_OFF_KM;
  // Once the leader has reached the line, the offer is over for this ride.
  useEffect(() => {
    if (onLine && rideId) setJoinedRide(rideId);
  }, [onLine, rideId]);

  const gapKm =
    usable && rideId !== joinedRide && rideId !== dismissedRide ? startGapKm(fix!, ride!.route) : null;

  const start = useCallback(async () => {
    if (!ride || !fix || busy) return;
    setBusy(true);
    setError(null);
    try {
      const join = joinIndex(fix, ride.route);
      const to = ride.route[join];
      const roads = await getRouteOptions([
        [fix.lng, fix.lat],
        [to.lng, to.lat],
      ]);
      const lead = roads[0]?.coordinates ?? [];
      if (lead.length < 2) {
        throw Object.assign(new Error("Couldn't find a road from here to the route. Try again in a minute."), { code: "22023" });
      }
      await shareRoute(ride.id, routeFromHere(lead, ride.route, join), ride.routeVersion);
      track("ride_rerouted", { from: "start" });
      setJoinedRide(ride.id);
      void qc.invalidateQueries({ queryKey: liveKeys.ride(ride.id) });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }, [ride, fix, busy, qc]);

  const keep = useCallback(() => setDismissedRide(rideId), [rideId]);

  return { gapKm, busy, error, start, keep };
}
