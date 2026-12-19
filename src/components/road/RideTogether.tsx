/**
 * "Ride together" in Ride Mode (P7.6a): start a live ride from a saved trip or
 * join one with a code, then see the group on the route, who's behind, who's
 * stopped and who has lost signal.
 *
 * Your position is shared with the ride's members only, only while this
 * screen is open, and it's deleted when the ride ends. Alerts show here, and
 * go to the group's phones as app push (P11.3, `useRideAlertReporter`).
 *
 * The route follows the leader (R2.0): when the leader rides off the line, their
 * app plans a new one from where they are and shares it after 30 s, unless they
 * keep the old route. Everyone sees the change; Google Maps still navigates.
 *
 * R1.47: the group is drawn on Ride Mode's one map at the top of the screen,
 * not here: this card hands the route, regroup points and riders up through
 * `onMapData`, and Ride Mode draws them with the fuel and dhaba pins.
 */
import { buzz } from "@/lib/native/haptics";
import { askForPush } from "@/lib/native/push";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Copy, Flag, Loader2, LogOut, Navigation, Route, Share2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useSosRequests } from "@/hooks/useSosRequests";
import {
  useCurrentLiveRideId,
  useJoinLiveRide,
  useLeaderReroute,
  useRepairSketchRoute,
  useLeaveLiveRide,
  useLiveMembers,
  useLivePositions,
  useLivePublisher,
  useLiveRide,
  useRideAlertReporter,
  useRideableTrips,
  useStartFromHere,
  useStartLiveRide,
  useUpdateLiveRide,
} from "@/hooks/useLiveRide";
import {
  GAP_KM,
  JOIN_CODE_RE,
  clockText,
  groupAlerts,
  lastSeenText,
  liveRideErrorMessage,
  nextRegroup,
  normalizeCode,
  pushAlerts,
  riderStates,
  durationText,
  joinLink,
  navigateHref,
  type RiderState,
} from "@/lib/liveRide";
import type { PendingRoute } from "@/hooks/useLiveRide";
import type { Fix } from "@/lib/ride";
import type { LatLng } from "@/types";
import type { LiveStop } from "@/lib/liveRide";
import { haversineKm } from "@/lib/geo/corridor";
import { cn } from "@/lib/utils";

import SaveMapButton from "./SaveMapButton";

/** What Ride Mode's map draws for a group ride. */
export interface GroupMapData {
  route: LatLng[];
  previousRoute: LatLng[];
  regroup: LiveStop[];
  riders: RiderState[];
  destinationName?: string;
}

const kmText = (km: number) => (km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m` : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`);

/* ------------------------------------------------------------------ */

const StartOrJoin = ({ userId, onStarted }: { userId: string; onStarted?: () => void }) => {
  const trips = useRideableTrips(userId);
  const start = useStartLiveRide();
  const join = useJoinLiveRide();
  const [tripId, setTripId] = useState("");
  const [code, setCode] = useState("");
  const clean = normalizeCode(code);

  useEffect(() => {
    if (!tripId && trips.data?.[0]) setTripId(trips.data[0].id);
  }, [tripId, trips.data]);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="live-trip" className="block text-sm font-medium text-foreground">
          Start a group ride
        </label>
        {trips.isLoading ? (
          <Skeleton className="h-12 w-full rounded-xl" />
        ) : (trips.data?.length ?? 0) === 0 ? (
          <p className="text-sm text-muted-foreground">
            You need a saved trip with a route.{" "}
            <Link to="/plan" className="font-medium text-primary underline underline-offset-2">
              Plan a trip
            </Link>{" "}
            and save it, then come back.
          </p>
        ) : (
          <>
            <select
              id="live-trip"
              value={tripId}
              onChange={(e) => setTripId(e.target.value)}
              className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground"
            >
              {trips.data!.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.start_location} → {t.end_location})
                </option>
              ))}
            </select>
            <Button
              type="button"
              className="h-12 w-full text-base"
              disabled={!tripId || start.isPending}
              onClick={() =>
                start.mutate(
                  { tripId },
                  {
                    onError: (e) => toast.error(liveRideErrorMessage(e)),
                    onSuccess: () => {
                      toast.success("Ride started. Share the code with your group.");
                      onStarted?.();
                    },
                  },
                )
              }
            >
              {start.isPending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Flag className="h-5 w-5" aria-hidden="true" />}
              Start ride
            </Button>
          </>
        )}
      </div>

      <form
        className="space-y-2 border-t border-border pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!JOIN_CODE_RE.test(clean)) return;
          join.mutate(clean, {
            onError: (err) => toast.error(liveRideErrorMessage(err)),
            onSuccess: () => {
              toast.success("You've joined the ride.");
              onStarted?.();
            },
          });
        }}
      >
        <label htmlFor="live-code" className="block text-sm font-medium text-foreground">
          Join with a code
        </label>
        <div className="flex gap-2">
          <Input
            id="live-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. K7MPQ2"
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={8}
            className="h-12 flex-1 font-mono text-lg tracking-widest"
          />
          <Button type="submit" className="h-12 px-5 text-base" disabled={!JOIN_CODE_RE.test(clean) || join.isPending}>
            {join.isPending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : "Join"}
          </Button>
        </div>
      </form>
    </div>
  );
};

/* ------------------------------------------------------------------ */

const statusText = (r: RiderState) => {
  if (r.status === "waiting") return "Not sharing yet";
  if (r.status === "no_signal") return lastSeenText(r.ageMin);
  if (r.status === "stopped") return `Stopped ${durationText(r.stoppedMin!)}`;
  return "Riding";
};

const RiderRow = ({ r }: { r: RiderState }) => (
  <li className="flex items-center justify-between gap-3 py-2">
    <div className="min-w-0">
      <p className="truncate font-medium text-foreground">
        {r.name}
        {r.isMe && <span className="text-muted-foreground"> (you)</span>}
        {r.sos && <span className="ml-1.5 rounded-full bg-danger px-2 py-0.5 text-xs font-semibold text-danger-foreground">SOS</span>}
        {r.isSweep && <span className="ml-1.5 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Sweep</span>}
        {r.isOwner && <span className="ml-1.5 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Started it</span>}
      </p>
      <p
        className={cn(
          "text-sm",
          r.status === "riding" ? "text-forest" : r.status === "stopped" ? "text-travel-warning" : "text-muted-foreground",
        )}
      >
        {statusText(r)}
        {r.status !== "waiting" && r.status !== "no_signal" && r.ageMin! >= 1 && ` · ${lastSeenText(r.ageMin).toLowerCase()}`}
      </p>
    </div>
    <p className={cn("shrink-0 text-sm tabular-nums", r.behindKm !== null && r.behindKm >= GAP_KM && !r.isSweep ? "font-semibold text-danger" : "text-muted-foreground")}>
      {r.offRoute ? "Off route" : r.behindKm === null ? "" : r.behindKm < 0.5 ? "In front" : `${kmText(r.behindKm)} behind`}
    </p>
  </li>
);

/** Leader only: the new route waiting to go to the group, with a countdown. */
const PendingReroute = ({
  pending,
  sharing,
  onShare,
  onKeep,
}: {
  pending: PendingRoute;
  sharing: boolean;
  onShare: () => void;
  onKeep: () => void;
}) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const secs = Math.max(0, Math.ceil((pending.sendAt - now) / 1000));
  return (
    <div role="status" className="space-y-3 rounded-2xl border border-primary/40 bg-primary/10 p-3">
      <p className="flex items-start gap-2 text-base font-medium text-foreground">
        <Route className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <span>
          You're off the group's route. A new route from here goes to the group
          {secs > 0 ? ` in ${secs} s.` : " now."}
        </span>
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="h-12 flex-1 text-base" onClick={onKeep} disabled={sharing}>
          Keep the old route
        </Button>
        <Button type="button" className="h-12 flex-1 text-base" onClick={onShare} disabled={sharing}>
          {sharing && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
          Share now
        </Button>
      </div>
    </div>
  );
};

const InRide = ({
  rideId,
  userId,
  fix,
  online,
  tracking,
  onMapData,
}: {
  rideId: string;
  userId: string;
  fix: Fix | null;
  online: boolean;
  tracking: boolean;
  onMapData?: (d: GroupMapData | null) => void;
}) => {
  const ride = useLiveRide(rideId);
  const members = useLiveMembers(rideId);
  const positions = useLivePositions(rideId);
  const leave = useLeaveLiveRide();
  const update = useUpdateLiveRide(rideId);
  const [confirmLeave, setConfirmLeave] = useState(false);
  // Open SOS alerts (all riders); the group's own are flagged first (P7.6b).
  const { sosQuery } = useSosRequests();
  const sosKey = (sosQuery.data ?? []).map((x) => x.user_id).sort().join(",");
  const sosIds = useMemo(() => new Set(sosKey ? sosKey.split(",") : []), [sosKey]);
  const [now, setNow] = useState(() => Date.now());
  useLivePublisher(ride.data ? rideId : null, fix, online, tracking);
  const isOwner = ride.data?.ownerId === userId;
  const reroute = useLeaderReroute(ride.data, fix, online, isOwner);
  const fromHere = useStartFromHere(ride.data, fix, isOwner);
  useRepairSketchRoute(ride.data, isOwner, online);
  const [dismissedVersion, setDismissedVersion] = useState<number | null>(null);

  useEffect(() => {
    if (reroute.error) toast.error(liveRideErrorMessage(reroute.error));
  }, [reroute.error]);
  useEffect(() => {
    if (fromHere.error) toast.error(liveRideErrorMessage(fromHere.error));
  }, [fromHere.error]);

  // Ages ("last seen 6 min ago") tick without new data.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const r = ride.data;
  const states = useMemo(
    () =>
      r && members.data
        ? riderStates({ members: members.data, positions: positions.data ?? [], route: r.route, me: userId, ownerId: r.ownerId, sweepId: r.sweepUserId, sosIds, now })
        : [],
    [r, members.data, positions.data, userId, sosIds, now],
  );
  const alerts = useMemo(() => groupAlerts(states), [states]);
  // The same alerts as app push for the group's phones (P11.3), plus "I reached a regroup point".
  const toPush = useMemo(
    () => pushAlerts(states, r ? { stops: r.stops, regroupIdx: r.regroupStops, route: r.route } : undefined),
    [states, r],
  );
  useRideAlertReporter(r ? rideId : null, toPush, online);
  // Group alerts and SOS reach a pocket only with notifications allowed: ask here, where it's clear why.
  useEffect(() => {
    void askForPush().catch(() => undefined);
  }, []);
  const regroup = useMemo(() => (r ? r.regroupStops.map((i) => r.stops[i]).filter(Boolean) : []), [r]);
  // The destination pin's name: the trip's last stop, if it's where the line ends.
  const destinationName = useMemo(() => {
    const last = r?.stops[r.stops.length - 1];
    const end = r?.route[r.route.length - 1];
    return last && end && haversineKm(last, end) <= 1 ? last.name : undefined;
  }, [r]);
  const me = states.find((s) => s.isMe) ?? null;
  const nextStop = r && me ? nextRegroup(r.stops, r.regroupStops, r.route, me.alongKm) : null;

  // Hand the group to Ride Mode's map; gone when the ride is.
  useEffect(() => {
    if (!onMapData) return;
    onMapData(r ? { route: r.route, previousRoute: r.previousRoute, regroup, riders: states, destinationName } : null);
  }, [onMapData, r, regroup, states, destinationName]);
  useEffect(() => () => onMapData?.(null), [onMapData]);

  // A buzz when the lead changes the route while this screen is open (the push covers a pocket).
  const routeVersion = r?.routeVersion;
  const seenVersion = useRef<number | null>(null);
  useEffect(() => {
    if (routeVersion === undefined) return;
    if (seenVersion.current !== null && routeVersion > seenVersion.current && !isOwner) buzz("alert");
    seenVersion.current = routeVersion;
  }, [routeVersion, isOwner]);

  // Someone we don't know yet is sending positions (the members update was missed): refresh the list.
  const refetchMembers = members.refetch;
  useEffect(() => {
    if (!members.data || !positions.data) return;
    const known = new Set(members.data.map((m) => m.userId));
    if (positions.data.some((p) => !known.has(p.user_id))) void refetchMembers();
  }, [members.data, positions.data, refetchMembers]);

  // A short buzz when a new gap alert appears (where the phone supports it).
  const seen = useRef(new Set<string>());
  useEffect(() => {
    const fresh = alerts.filter((a) => a.tone === "danger" && !seen.current.has(a.key));
    alerts.forEach((a) => seen.current.add(a.key));
    if (fresh.length > 0) buzz("alert");
  }, [alerts]);

  if (ride.isLoading || members.isLoading) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (!r) {
    return <p className="text-sm text-muted-foreground">This ride has ended.</p>;
  }

  const share = async () => {
    const url = joinLink(r.joinCode);
    const text = `Ride with me on Ridgeloom: ${r.title}. Join with code ${r.joinCode}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: r.title, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast.success("Invite copied");
    } catch {
      /* the rider closed the share sheet */
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-foreground">{r.title}</p>
          <p className="text-sm text-muted-foreground">
            Code <span className="font-mono text-base font-semibold tracking-widest text-foreground">{r.joinCode}</span> ·{" "}
            {states.length} rider{states.length === 1 ? "" : "s"}
            {r.eventId && (
              <>
                {" · "}
                <Link to={`/convoys/${r.eventId}`} className="font-medium text-primary hover:underline">
                  Convoy plan
                </Link>
              </>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11" onClick={share}>
            {typeof navigator !== "undefined" && "share" in navigator ? <Share2 className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            Invite
          </Button>
        </div>
      </div>

      {alerts.length > 0 && (
        <ul className="space-y-2" aria-live="polite">
          {alerts.map((a) => (
            <li
              key={a.key}
              className={cn(
                "flex items-center gap-2 rounded-2xl px-3 py-2.5 text-base font-medium",
                a.tone === "danger" ? "bg-danger/10 text-danger" : "bg-travel-warning/10 text-travel-warning",
              )}
            >
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              {a.text}
            </li>
          ))}
        </ul>
      )}

      {isOwner && fromHere.gapKm !== null && online && !reroute.pending && (
        <div role="status" className="space-y-3 rounded-2xl border border-primary/40 bg-primary/10 p-3">
          <p className="flex items-start gap-2 text-base font-medium text-foreground">
            <Route className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              You're {kmText(fromHere.gapKm)} from the route. Start it from where you are? The group gets the new line.
            </span>
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-12 flex-1 text-base" onClick={fromHere.keep} disabled={fromHere.busy}>
              Keep the route
            </Button>
            <Button type="button" className="h-12 flex-1 text-base" onClick={() => void fromHere.start()} disabled={fromHere.busy}>
              {fromHere.busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
              Start from here
            </Button>
          </div>
        </div>
      )}

      {isOwner && reroute.pending && (
        <PendingReroute pending={reroute.pending} sharing={reroute.sharing} onShare={() => void reroute.share()} onKeep={reroute.keepOld} />
      )}

      {r.routeChangedAt && r.previousRoute.length >= 2 && dismissedVersion !== r.routeVersion && (
        <div role="status" className="space-y-2 rounded-2xl bg-muted px-3 py-2.5">
          <div className="flex items-start justify-between gap-2">
            <p className="flex items-start gap-2 text-base font-medium text-foreground">
              <Route className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              {isOwner ? "You changed the group's route" : "The lead changed the route"} at {clockText(r.routeChangedAt)}
            </p>
            <button
              type="button"
              onClick={() => setDismissedVersion(r.routeVersion)}
              className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
              aria-label="Hide this message"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <p className="text-sm text-muted-foreground">The old route is greyed out on the map.</p>
          {!isOwner && navigateHref(r.route) && (
            <Button asChild className="h-12 w-full text-base">
              <a href={navigateHref(r.route)!} target="_blank" rel="noopener noreferrer">
                <Navigation className="h-5 w-5" aria-hidden="true" />
                Navigate in Google Maps
              </a>
            </Button>
          )}
        </div>
      )}

      {nextStop && (
        <p className="rounded-2xl bg-muted px-3 py-2.5 text-sm text-foreground">
          Next regroup: <span className="font-semibold">{nextStop.stop.name}</span>, {kmText(nextStop.km)} ahead
        </p>
      )}

      <SaveMapButton owner={`ride:${rideId}`} line={r.route} />

      <ul className="divide-y divide-border">
        {states.map((s) => (
          <RiderRow key={s.userId} r={s} />
        ))}
      </ul>

      {!online && (
        <p className="text-sm text-muted-foreground">
          No signal: the group sees where you were last. Your position goes out again as soon as you're back online.
        </p>
      )}

      {isOwner && (
        <details className="rounded-2xl border border-border p-3">
          <summary className="cursor-pointer text-sm font-medium text-foreground">Ride settings: sweep rider and regroup points</summary>
          <div className="mt-3 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="live-sweep" className="block text-sm text-foreground">
                Sweep rider (rides last; gap alerts skip them)
              </label>
              <select
                id="live-sweep"
                value={r.sweepUserId ?? ""}
                onChange={(e) =>
                  update.mutate({ sweep_user_id: e.target.value || null }, { onError: (err) => toast.error(liveRideErrorMessage(err)) })
                }
                className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base"
              >
                <option value="">No sweep rider</option>
                {(members.data ?? []).map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            {r.stops.length > 0 && (
              <fieldset className="space-y-1.5">
                <legend className="text-sm text-foreground">Regroup at</legend>
                {r.stops.map((s, i) => {
                  const on = r.regroupStops.includes(i);
                  return (
                    <label key={`${s.name}-${i}`} className="flex min-h-10 items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        className="h-5 w-5"
                        checked={on}
                        onChange={() =>
                          update.mutate(
                            { regroup_stops: on ? r.regroupStops.filter((x) => x !== i) : [...r.regroupStops, i].sort((a, b) => a - b) },
                            { onError: (err) => toast.error(liveRideErrorMessage(err)) },
                          )
                        }
                      />
                      {s.name}
                    </label>
                  );
                })}
              </fieldset>
            )}
          </div>
        </details>
      )}

      <Button
        type="button"
        variant={confirmLeave ? "destructive" : "outline"}
        className="h-12 w-full text-base"
        disabled={leave.isPending}
        onClick={() => {
          if (!confirmLeave) {
            setConfirmLeave(true);
            setTimeout(() => setConfirmLeave(false), 5000);
            return;
          }
          leave.mutate(
            { id: rideId, end: isOwner },
            {
              onSuccess: () => toast.success(isOwner ? "Ride ended. Everyone's positions are deleted." : "You've left the ride."),
              onError: (e) => toast.error(liveRideErrorMessage(e)),
            },
          );
        }}
      >
        <LogOut className="h-5 w-5" aria-hidden="true" />
        {confirmLeave ? (isOwner ? "Tap again to end the ride for everyone" : "Tap again to leave") : isOwner ? "End ride" : "Leave ride"}
      </Button>
    </div>
  );
};

/* ------------------------------------------------------------------ */

const RideTogether = ({
  fix,
  online,
  tracking,
  onMapData,
  onStarted,
}: {
  fix: Fix | null;
  online: boolean;
  tracking: boolean;
  /** The group for Ride Mode's map (R1.47). */
  onMapData?: (d: GroupMapData | null) => void;
  /** A ride was started or joined: Ride Mode scrolls up to the map. */
  onStarted?: () => void;
}) => {
  const { user, loading } = useAuth();
  const current = useCurrentLiveRideId(user?.id);

  return (
    <section aria-label="Ride together" className="space-y-3 rounded-3xl border border-border bg-card p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        <Users className="h-4 w-4" aria-hidden="true" />
        Ride together
      </h2>
      {loading ? (
        <Skeleton className="h-24 w-full rounded-2xl" />
      ) : !user ? (
        <p className="text-sm text-muted-foreground">
          See your group on the route, who's fallen behind and who's lost signal.{" "}
          <Link to={`/auth?redirect=${encodeURIComponent("/road/ride")}`} className="font-medium text-primary underline underline-offset-2">
            Sign in to ride together
          </Link>
        </p>
      ) : current.isLoading ? (
        <Skeleton className="h-24 w-full rounded-2xl" />
      ) : current.isError && !online ? (
        <p className="text-sm text-muted-foreground">No signal. Ride together needs signal to start or join a ride.</p>
      ) : current.data ? (
        <InRide rideId={current.data} userId={user.id} fix={fix} online={online} tracking={tracking} onMapData={onMapData} />
      ) : (
        <StartOrJoin userId={user.id} onStarted={onStarted} />
      )}
      <p className="text-xs text-muted-foreground">
        Your position is shared only with this ride's riders, only while Ride Mode is open, and it's deleted when the ride ends.
      </p>
    </section>
  );
};

export default RideTogether;
