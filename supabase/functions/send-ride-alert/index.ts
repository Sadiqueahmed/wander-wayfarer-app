/**
 * Ride together alerts as app push (P11.3): gaps, stops, no signal, regroup.
 *
 * Every phone in the group works out the alerts from the same positions
 * (src/lib/liveRide.ts, `pushAlerts`), and any of them may report one here.
 * This function:
 *  1. checks the caller is in the live ride;
 *  2. checks the alert against the database where it can (fresh positions,
 *     how long since they moved, the regroup stop and the caller's position);
 *  3. sends it once per cooldown, however many phones report it
 *     (claim_ride_alert), to the rest of the group's app installs;
 *  4. builds the text itself from names in the database, never from the request.
 *
 * Body: { ride_id, kind: "gap" | "stopped" | "no_signal", subject: <user id>, km? }
 *    or { ride_id, kind: "regroup", subject: <stop index> }
 *    or { ride_id, kind: "convoy_start", subject: <convoy event id> }: the
 *       convoy's ride is on (step 3 of Ride to the festival). Only the ride's
 *       owner reports it; it goes to the convoy's going riders who haven't
 *       joined yet, once a day.
 *    or { ride_id, kind: "route_changed", subject: <route version> }: the
 *       leader's app shared a new route (R2.0). Only the owner reports it,
 *       within 10 minutes of the change; it goes to the rest of the group once
 *       per route version.
 *    or { ride_id, kind: "stop_added", subject: <route version>, stop: <stop index> }:
 *       the leader added a fuel stop or dhaba to the route (R2.4). Same checks
 *       as route_changed; the stop's name comes from the ride's stops.
 *    or { ride_id, kind: "stop_suggested", subject: "<lat>,<lng>" }: a rider
 *       asks the leader to add a place. Goes to the leader only, once per place
 *       every 15 minutes. The place must be within 60 km of the rider. No
 *       place name is sent: the leader's app finds it at that spot.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { guarded } from "../_shared/guard.ts";
import { pushToUsers } from "../_shared/fcm.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Same thresholds as pushAlerts in src/lib/liveRide.ts.
const GAP_KM = 5;
const STOPPED_PUSH_MIN = 15;
const NO_SIGNAL_PUSH_MIN = 20;
/** A position older than this isn't "riding" any more. */
const FRESH_MIN = 5;
/** The caller must be this close to a regroup stop to say they've reached it. */
const REGROUP_NEAR_KM = 1.5;
/** Everyone else this close: the group is stopped together, not news. */
const TOGETHER_KM = 2;
const IDLE_RIDE_H = 12;

const COOLDOWN: Record<Kind, string> = {
  gap: "30 minutes",
  stopped: "45 minutes",
  no_signal: "60 minutes",
  regroup: "24 hours",
  convoy_start: "24 hours",
  route_changed: "24 hours",
  stop_added: "24 hours",
  stop_suggested: "15 minutes",
};
/** A suggested stop further than this from the rider isn't on their ride. */
const SUGGEST_MAX_KM = 60;
const LATLNG = /^(-?\d{1,2}\.\d{1,5}),(-?\d{1,3}\.\d{1,5})$/;
/** A route change older than this isn't news any more. */
const ROUTE_CHANGED_FRESH_MIN = 10;

type Kind = "gap" | "stopped" | "no_signal" | "regroup" | "convoy_start" | "route_changed" | "stop_added" | "stop_suggested";
const KINDS = new Set<Kind>(["gap", "stopped", "no_signal", "regroup", "convoy_start", "route_changed", "stop_added", "stop_suggested"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

const minutesSince = (iso: string) => (Date.now() - Date.parse(iso)) / 60_000;

/** "25 min", "1 h 10 min". */
function duration(min: number): string {
  const m = Math.max(1, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

const firstName = (full: string | null | undefined) => (full || "").trim().split(/\s+/)[0] || "A rider";

Deno.serve(guarded({ fn: "send-ride-alert", auth: "public" }, async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Unauthorized" }, 401);
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    const user = userData?.user;
    if (userError || !user) return json({ error: "Unauthorized" }, 401);

    let body: { ride_id?: unknown; kind?: unknown; subject?: unknown; km?: unknown; stop?: unknown } = {};
    try { body = await req.json(); } catch { /* checked below */ }
    const rideId = typeof body.ride_id === "string" ? body.ride_id : "";
    const kind = body.kind as Kind;
    const subject = typeof body.subject === "string" || typeof body.subject === "number" ? String(body.subject) : "";
    if (!UUID.test(rideId) || !KINDS.has(kind)) return json({ error: "ride_id and kind are required" }, 400);
    const subjectRe =
      kind === "regroup" ? /^\d{1,3}$/ : kind === "route_changed" || kind === "stop_added" ? /^\d{1,6}$/ : kind === "stop_suggested" ? LATLNG : UUID;
    if (!subjectRe.test(subject)) return json({ error: "Bad subject" }, 400);

    // 1. An active ride the caller is in.
    const since = new Date(Date.now() - IDLE_RIDE_H * 3600_000).toISOString();
    const { data: ride, error: rideError } = await supabase
      .from("live_rides")
      .select("id, owner_id, event_id, title, stops, regroup_stops, sweep_user_id, route_version, route_changed_at")
      .eq("id", rideId)
      .eq("status", "active")
      .gt("last_activity_at", since)
      .maybeSingle();
    if (rideError) throw rideError;
    if (!ride) return json({ error: "Ride not found" }, 404);

    const { data: members, error: membersError } = await supabase.from("live_ride_members").select("user_id").eq("ride_id", rideId);
    if (membersError) throw membersError;
    const memberIds = (members || []).map((m: { user_id: string }) => m.user_id);
    if (!memberIds.includes(user.id)) return json({ error: "Ride not found" }, 404);

    const { data: positions, error: posError } = await supabase
      .from("live_positions")
      .select("user_id, lat, lng, recorded_at, moved_at")
      .eq("ride_id", rideId);
    if (posError) throw posError;
    type Pos = { user_id: string; lat: number; lng: number; recorded_at: string; moved_at: string };
    const posOf = new Map<string, Pos>(((positions || []) as Pos[]).map((p) => [p.user_id, p]));

    // 2. Is it true?
    let title = "";
    let text = "";
    let recipients: string[];
    let url = "/road/ride";
    if (kind === "convoy_start") {
      if (ride.owner_id !== user.id || ride.event_id !== subject) return json({ error: "Not this convoy's ride" }, 409);
      const { data: going, error: goingError } = await supabase
        .from("event_rsvps")
        .select("user_id")
        .eq("event_id", subject)
        .eq("status", "going");
      if (goingError) throw goingError;
      const { data: me } = await supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
      title = `On the road: ${String(ride.title).slice(0, 60)}`;
      text = `${firstName(me?.full_name)} started the ride. Tap to join and see each other on the route.`;
      recipients = (going || []).map((g: { user_id: string }) => g.user_id).filter((id: string) => !memberIds.includes(id));
      url = `/convoys/${subject}`;
    } else if (kind === "route_changed") {
      if (
        ride.owner_id !== user.id ||
        String(ride.route_version) !== subject ||
        !ride.route_changed_at ||
        minutesSince(ride.route_changed_at) > ROUTE_CHANGED_FRESH_MIN
      ) {
        return json({ error: "No new route" }, 409);
      }
      const { data: me } = await supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
      title = "The lead changed the route";
      text = `${firstName(me?.full_name)} is taking a different road. Open Ride Mode to see the new line.`;
      recipients = memberIds.filter((id: string) => id !== user.id);
    } else if (kind === "stop_added") {
      const idx = Number(body.stop);
      const stop = Array.isArray(ride.stops) && Number.isInteger(idx) ? ride.stops[idx] : null;
      if (
        ride.owner_id !== user.id ||
        String(ride.route_version) !== subject ||
        !ride.route_changed_at ||
        minutesSince(ride.route_changed_at) > ROUTE_CHANGED_FRESH_MIN ||
        !stop
      ) {
        return json({ error: "No new stop" }, 409);
      }
      const { data: me } = await supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
      title = `The lead added a stop: ${String(stop.name || "a stop").slice(0, 60)}`;
      text = `${firstName(me?.full_name)} changed the route to go through it. Open Ride Mode to see the new line.`;
      recipients = memberIds.filter((id: string) => id !== user.id);
    } else if (kind === "stop_suggested") {
      const [, lat, lng] = subject.match(LATLNG)!;
      const place = { lat: Number(lat), lng: Number(lng) };
      const mine = posOf.get(user.id);
      if (ride.owner_id === user.id) return json({ error: "You lead this ride" }, 409);
      if (!mine || minutesSince(mine.recorded_at) > FRESH_MIN || haversineKm(mine, place) > SUGGEST_MAX_KM) {
        return json({ error: "Too far from you" }, 409);
      }
      const { data: me } = await supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
      title = `${firstName(me?.full_name)} suggests a stop`;
      text = "Tap to see it and add it to the route.";
      recipients = [ride.owner_id];
      url = `/road/ride?stop=${place.lat},${place.lng}`;
    } else if (kind === "regroup") {
      const idx = Number(subject);
      const stop = Array.isArray(ride.stops) ? ride.stops[idx] : null;
      const mine = posOf.get(user.id);
      if (!stop || !(ride.regroup_stops || []).includes(idx)) return json({ error: "Not a regroup point" }, 409);
      if (!mine || minutesSince(mine.recorded_at) > FRESH_MIN || haversineKm(mine, stop) > REGROUP_NEAR_KM) {
        return json({ error: "Not at the regroup point" }, 409);
      }
      const { data: me } = await supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
      title = `${firstName(me?.full_name)} reached ${String(stop.name || "the regroup point").slice(0, 60)}`;
      text = "Regroup point: the group meets here.";
      recipients = memberIds.filter((id: string) => id !== user.id);
    } else {
      if (!memberIds.includes(subject) || subject === user.id) return json({ error: "Not in this ride" }, 409);
      const p = posOf.get(subject);
      if (!p) return json({ error: "No position yet" }, 409);
      const age = minutesSince(p.recorded_at);
      const { data: them } = await supabase.from("profiles").select("full_name").eq("user_id", subject).maybeSingle();
      const name = firstName(them?.full_name);

      if (kind === "gap") {
        const km = Number(body.km);
        if (subject === ride.sweep_user_id || age > FRESH_MIN || !Number.isFinite(km) || km < GAP_KM || km > 1000) {
          return json({ error: "No gap" }, 409);
        }
        // Road distance is never shorter than a straight line: someone fresh must be at least
        // a third of that away (hairpins), and at least 1 km.
        const farthest = Math.max(
          0,
          ...memberIds
            .filter((id: string) => id !== subject)
            .map((id: string) => posOf.get(id))
            .filter((q): q is Pos => Boolean(q) && minutesSince(q!.recorded_at) <= FRESH_MIN)
            .map((q) => haversineKm(p, q)),
        );
        if (farthest < Math.max(1, km / 3)) return json({ error: "No gap" }, 409);
        title = `${name} is ${Math.round(km)} km behind`;
        text = "Find a safe spot to wait, or check on them in Ride Mode.";
      } else if (kind === "stopped") {
        const still = minutesSince(p.moved_at);
        if (age > FRESH_MIN || still < STOPPED_PUSH_MIN) return json({ error: "Not stopped" }, 409);
        // Not news: stopped at one of the trip's stops, or the whole group is stopped with them.
        const atStop = (Array.isArray(ride.stops) ? ride.stops : []).some(
          (s: { lat?: number; lng?: number }) => typeof s?.lat === "number" && typeof s?.lng === "number" && haversineKm(p, s as { lat: number; lng: number }) <= REGROUP_NEAR_KM,
        );
        const othersAway = memberIds
          .filter((id: string) => id !== subject)
          .map((id: string) => posOf.get(id))
          .some((q) => Boolean(q) && minutesSince(q!.recorded_at) <= FRESH_MIN && haversineKm(p, q!) > TOGETHER_KM);
        if (atStop || !othersAway) return json({ error: "Stopped with the group" }, 409);
        title = `${name} has stopped`;
        text = `No movement for ${duration(still)}. Check on them in Ride Mode.`;
      } else {
        if (age < NO_SIGNAL_PUSH_MIN || age > IDLE_RIDE_H * 60) return json({ error: "Signal is fine" }, 409);
        title = `No signal from ${name}`;
        text = `Last seen ${duration(age)} ago. Many roads here have no signal, so it may be nothing.`;
      }
      recipients = memberIds.filter((id: string) => id !== subject);
    }

    // 3. Once per cooldown, whoever reports it first.
    const { data: claimed, error: claimError } = await supabase.rpc("claim_ride_alert", {
      p_ride: rideId,
      p_kind: kind,
      p_subject: subject,
      p_cooldown: COOLDOWN[kind],
    });
    if (claimError) throw claimError;
    if (!claimed) return json({ sent: 0, duplicate: true });

    const sent = await pushToUsers(supabase, recipients, {
      title,
      body: text,
      channel: "ride_alerts",
      tag: `${kind}:${subject}`,
      url,
      data: { type: "ride_alert", kind, ride_id: rideId },
    });
    return json({ sent });
  } catch (err) {
    console.error("send-ride-alert error:", err instanceof Error ? err.message : err);
    return json({ error: "Could not send the alert" }, 500);
  }
}));
