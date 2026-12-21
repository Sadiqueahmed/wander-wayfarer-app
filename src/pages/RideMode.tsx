/**
 * /road/ride: Ride Mode (P7.5). A big-button screen for the handlebar mount.
 *
 * While it's open it follows the rider (GPS + screen wake lock) and shows the
 * next fuel, the next ATM and the signal ahead: along a saved trip's route if
 * one is chosen and the rider is on it, otherwise in the direction of travel.
 * "Save for this trip" stores what's along the route on the device first, so
 * it all still works with no signal. SOS and 112 are always one tap away, and
 * One map at the top (R1.47) holds everything: the route, the rider, the
 * group in a group ride, and the pumps or dhabas when Fuel or Dhaba is on,
 * with a short list under the buttons where the leader can add one to the
 * route (Google Maps is the fallback).
 * On a saved trip, the Next fuel tile also warns before a long stretch with
 * no fuel ("Last fuel for 84 km") and, inside one, says how far the next pump
 * is (R1.35d).
 * "Ride together" (P7.6a) shows the group on a shared route; "Tell home" (P7.6b)
 * shares it with family and sends check-ins.
 *
 * Privacy as on /road: only a snapped ~5 km grid point goes to OpenStreetMap,
 * and the rider's movement is never stored.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Banknote,
  CloudDownload,
  CloudOff,
  Fuel,
  Loader2,
  LocateFixed,
  MonitorSmartphone,
  Share2,
  Navigation,
  Phone,
  Route,
  Signal,
  Siren,
  UtensilsCrossed,
} from "lucide-react";
import SEO from "@/components/SEO";
import { Sheet, TrustBadge } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import OsmBadge, { MapDataBadge } from "@/components/road/OsmBadge";
import { useHelpPoints } from "@/hooks/useHelpPoints";
import { useOsmFood, useOsmPlaces, useSupplyReports } from "@/hooks/useFuelCashSignal";
import { useOnline } from "@/hooks/useOnline";
import { KeepSharingCard, SharingInterruptedNote } from "@/components/road/KeepSharing";
import SaveMapButton from "@/components/road/SaveMapButton";
import RideCardTitle from "@/components/road/RideCardTitle";
import { buzz } from "@/lib/native/haptics";
import { isNative } from "@/lib/native/platform";
import { useRideData, useRideNetworkReports, useSaveRideData, useSavedTrips, useTripLine, type SaveProgress } from "@/hooks/useRideData";
import { useRideTracking } from "@/hooks/useRideTracking";
import { useFeature } from "@/hooks/useAppConfig";
import { useRideCard } from "@/hooks/useRideCard";
import { useRoadLine } from "@/hooks/useRoadLine";
import { useAuth } from "@/hooks/useAuth";
import { useCurrentLiveRideId, useLiveArrivals, useLiveMembers, useLiveRide } from "@/hooks/useLiveRide";
import { useRideLog, useRideSummary } from "@/hooks/useSafeArrival";
import {
  STATUS_TEXT,
  byKmThenTrust,
  latestReports,
  mergeSupplies,
  reportKey,
  type LatestReport,
  type RadarPoint,
  type SupplyKind,
} from "@/lib/fuelCash";
import { signalLabel, summarizeCoverage } from "@/lib/network";
import { timeAgo } from "@/lib/roadReports";
import { AHEAD_MAX_KM, ahead, aheadWord, makeFrame, signalAhead, unionBy, type Frame } from "@/lib/ride";
import { mapsLink } from "@/lib/sos";
import { parseStopParam, placeKey, type FinderKind, type RidePlace } from "@/lib/rideStops";
import { haversineKm, projectOntoRoute } from "@/lib/geo/corridor";
import { lineLengthKm } from "@/lib/route-intel/scarcity";
import { rideCard, type RideCardFuel } from "@/lib/rideCard";
import { fuelWarning, rideFuelPlan, type FuelWarning } from "@/lib/route-intel/along";
import { cn } from "@/lib/utils";
import { isMapEngineConfigured } from "@/lib/map/engine";
import type { GroupMapData } from "@/components/road/RideTogether";

/** Further than this from the group's route: no "km to go" on the ride card (as on the ride bar). */
const CARD_ON_ROUTE_KM = 5;

const SosPanel = lazy(() => import("@/components/road/SosPanel"));
const RideTogether = lazy(() => import("@/components/road/RideTogether"));
const TellHome = lazy(() => import("@/components/road/TellHome"));
const StartRidePanel = lazy(() => import("@/components/road/StartRidePanel"));
const RideBar = lazy(() => import("@/components/road/RideBar"));
const EndRideButton = lazy(() => import("@/components/road/EndRideButton"));
const ArrivalNudge = lazy(() => import("@/components/road/SafeArrival").then((m) => ({ default: m.ArrivalNudge })));
const RideSummaryCard = lazy(() => import("@/components/road/SafeArrival").then((m) => ({ default: m.RideSummaryCard })));
const PlaceFinder = lazy(() => import("@/components/road/PlaceFinder"));
const RideMap = lazy(() => import("@/components/road/GroupMap"));

/** How many places the Fuel / Dhaba list shows. */
const FINDER_MAX = 10;
const SOURCE_DETAIL = { verified: "Verified", community: "Added by riders", mapbox: null, osm: null } as const;

const TRIP_KEY = "tw-ride-trip";
const NO_TRIP = "";

const readTrip = () => {
  try {
    return localStorage.getItem(TRIP_KEY) ?? NO_TRIP;
  } catch {
    return NO_TRIP;
  }
};
const writeTrip = (id: string) => {
  try {
    if (id) localStorage.setItem(TRIP_KEY, id);
    else localStorage.removeItem(TRIP_KEY);
  } catch {
    /* private mode: the choice just isn't remembered */
  }
};

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const kmText = (km: number) => (km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m` : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`);

/* ------------------------------------------------------------------ */

interface Hit extends RadarPoint {
  km: number;
  latest: LatestReport | null;
}

interface SupplyTileProps {
  kind: SupplyKind;
  hits: Hit[];
  frame: Frame | null;
  ready: boolean;
  /** OpenStreetMap hasn't answered yet / didn't answer, and there's no saved data. */
  osm: "ok" | "pending" | "failed" | "offline";
  /** Fuel only, on a fully saved trip (R1.35d). */
  warning?: FuelWarning | null;
  /** Inside the Ahead card's row (R1.57b): no card or title of its own. */
  bare?: boolean;
}

const SupplyTile = ({ kind, hits, frame, ready, osm, warning, bare = false }: SupplyTileProps) => {
  const title = kind === "fuel" ? "Next fuel" : "Next ATM";
  const [first, ...rest] = hits;
  return (
    <section aria-label={title} className={bare ? "" : "ride-card rounded-3xl p-4 sm:p-5"}>
      {!bare && (
        <RideCardTitle icon={kind === "fuel" ? Fuel : Banknote} tone={kind}>
          {title}
        </RideCardTitle>
      )}
      {!ready || !frame ? (
        <Skeleton className="mt-3 h-20 w-full rounded-2xl" />
      ) : !first && osm === "pending" ? (
        <p className="mt-3 flex items-center gap-2 text-base text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Nothing from riders yet. Checking OpenStreetMap…
        </p>
      ) : !first && warning?.type === "gap" ? (
        <div className="mt-3 rounded-2xl border border-travel-warning/40 bg-travel-warning/10 p-3" role="status">
          <p className="font-display text-3xl font-semibold tabular-nums text-foreground">About {Math.round(warning.remainingKm)} km</p>
          <p className="text-base text-foreground">
            {warning.next ? `with no fuel. Next pump: ${warning.next}.` : "with no fuel, to the end of your route."}
          </p>
        </div>
      ) : !first ? (
        <p className="mt-3 text-base text-foreground">
          {osm === "failed"
            ? `Nothing from riders within ${AHEAD_MAX_KM} km, and OpenStreetMap isn't answering right now. `
            : osm === "offline"
              ? "Nothing saved on this phone for here, and with no signal OpenStreetMap can't be checked. "
              : `Nothing known within ${AHEAD_MAX_KM} km ${frame.mode === "nearby" ? "of you" : "ahead"}. `}
          {kind === "fuel" ? "Fill up when you can." : "Carry cash."}
        </p>
      ) : (
        <>
          {warning?.type === "last" && (
            <p className="mt-3 rounded-2xl border border-travel-warning/40 bg-travel-warning/10 p-3 text-base font-semibold text-foreground" role="status">
              Last fuel for {Math.round(warning.gapKm)} km. Fill up here.
            </p>
          )}
          <p className="mt-2 font-display text-4xl font-semibold tabular-nums text-foreground">{kmText(first.km)}</p>
          <p className="text-sm text-muted-foreground">{aheadWord(frame.mode)}</p>
          <p className="mt-2 break-words text-lg font-semibold leading-snug text-foreground">{first.name}</p>
          {first.area && <p className="text-sm text-muted-foreground">{first.area}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {first.source === "osm" ? <OsmBadge /> : first.source === "mapbox" ? <MapDataBadge /> : <TrustBadge status={first.source} />}
            {first.open24h && <span className="text-xs text-muted-foreground">Open 24 hours</span>}
          </div>
          {first.latest && (
            <p className={cn("mt-2 text-sm font-medium", first.latest.status === "out" ? "text-danger" : "text-forest")}>
              {STATUS_TEXT[kind][first.latest.status].said} · {timeAgo(first.latest.at)}
            </p>
          )}
          <Button asChild size="lg" variant="outline" className="mt-3 h-14 w-full text-base">
            <a href={mapsLink(first.lat, first.lng)} target="_blank" rel="noreferrer">
              <Navigation className="h-5 w-5" aria-hidden="true" />
              Directions
            </a>
          </Button>
          {rest.length > 0 && (
            <ul className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
              {rest.map((h) => (
                <li key={h.key} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate text-foreground">
                    {h.name}
                    {h.latest?.status === "out" && <span className="text-danger"> · {STATUS_TEXT[kind].out.said.toLowerCase()}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{kmText(h.km)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
};

const SIGNAL_TONE: Record<string, string> = { data: "text-forest", calls: "text-travel-warning", none: "text-danger" };

const SignalTile = ({
  frame,
  reports,
  ready,
  bare = false,
}: {
  frame: Frame | null;
  reports: Parameters<typeof signalAhead>[1];
  ready: boolean;
  bare?: boolean;
}) => {
  const here = useMemo(() => (frame ? summarizeCoverage(reports, frame.here).filter((c) => c.latest) : []), [frame, reports]);
  const spots = useMemo(() => (frame && frame.mode !== "nearby" ? signalAhead(frame, reports) : []), [frame, reports]);
  return (
    <section aria-label="Signal" className={bare ? "" : "ride-card rounded-3xl p-4 sm:p-5"}>
      {!bare && (
        <RideCardTitle icon={Signal} tone="signal">
          Signal ahead
        </RideCardTitle>
      )}
      {!ready || !frame ? (
        <Skeleton className="mt-3 h-16 w-full rounded-2xl" />
      ) : (
        <div className="mt-2 space-y-3">
          <div>
            <p className="text-sm font-medium text-foreground">Here</p>
            {here.length === 0 ? (
              <p className="text-sm text-muted-foreground">No reports within 5 km.</p>
            ) : (
              <ul className="text-sm">
                {here.map((c) => (
                  <li key={c.carrier}>
                    {c.label}: <span className={SIGNAL_TONE[c.latest!.signal]}>{signalLabel(c.latest!.signal).toLowerCase()}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {frame.mode === "nearby" ? (
            <p className="text-sm text-muted-foreground">Start moving, or pick your trip, to see what's ahead.</p>
          ) : spots.length === 0 ? (
            <p className="text-sm text-muted-foreground">No signal reports ahead within {AHEAD_MAX_KM} km.</p>
          ) : (
            <ul className="space-y-2">
              {spots.map((s) => (
                <li key={s.km} className={cn("rounded-2xl p-3", s.dead ? "bg-danger/10" : "bg-muted")}>
                  <p className={cn("font-semibold", s.dead ? "text-danger" : "text-foreground")}>
                    {s.dead ? "No signal reported" : "Signal reported"} {kmText(s.km)} {aheadWord(frame.mode)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {s.carriers.map((c) => `${c.label} ${signalLabel(c.signal).toLowerCase()}`).join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};

/**
 * ATM and signal as two short rows under the fuel card (R1.57b): one line each
 * at a glance, the full detail a tap away. Fuel stays a full card: it's the
 * one riders run out of.
 */
const AheadRow = ({
  icon,
  tone,
  label,
  summary,
  alert = false,
  children,
}: {
  icon: typeof Fuel;
  tone: "atm" | "signal";
  label: string;
  summary: string;
  alert?: boolean;
  children: React.ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          buzz("tap");
          setOpen((o) => !o);
        }}
        className="flex min-h-[4rem] w-full items-center gap-3 px-4 py-3 text-left"
      >
        <RideCardTitle icon={icon} tone={tone} as="span" className="w-24 shrink-0">
          {label}
        </RideCardTitle>
        <span className={cn("min-w-0 flex-1 text-base leading-snug", alert ? "font-semibold text-danger" : "text-foreground")}>{summary}</span>
        <ChevronDown className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
};

/* ------------------------------------------------------------------ */

const RideMode = () => {
  const online = useOnline();
  // Riding together: the group ride's route counts as "your route" unless you picked an offline trip.
  const { user, loading: authLoading } = useAuth();
  const liveId = useCurrentLiveRideId(user?.id);
  const fullName = typeof user?.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";
  const myName = fullName.trim().split(/\s+/)[0] ?? "";
  const live = useLiveRide(liveId.data ?? null);
  const inGroup = Boolean(live.data);
  // RR1: the owner can pause starting new shared rides; one already going carries on.
  const sharingOn = useFeature("live_sharing");
  const members = useLiveMembers(live.data ? live.data.id : null);
  // In the app, a live ride keeps sharing with the screen off (P11.2).
  const { status, fix, anchor, wake, background, resumeBackground } = useRideTracking({ background: inGroup });
  // Safe arrival (R1.57c): km ridden on this phone, who's in, and the summary after.
  useRideLog(live.data?.id ?? null, fix);
  const arrivals = useLiveArrivals(live.data?.id ?? null);
  const iArrived = Boolean(user && (arrivals.data ?? []).some((a) => a.userId === user.id));
  const summary = useRideSummary();
  // A new ride hides the last one's summary.
  const showSummary = summary && (!live.data || summary.rideId === live.data.id);
  const [sosOpen, setSosOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Trip
  const trips = useSavedTrips();
  // "?trip=<offline pack id>" from a trip's Start ride (P11.8 B5b) picks that trip.
  const [tripId, setTripId] = useState<string>(() => new URLSearchParams(window.location.search).get("trip") ?? readTrip());
  useEffect(() => {
    // Forget a trip that has since been deleted from /offline.
    if (tripId && trips.data && !trips.data.some((t) => t.id === tripId)) setTripId(NO_TRIP);
  }, [tripId, trips.data]);
  useEffect(() => writeTrip(tripId), [tripId]);
  const line = useTripLine(tripId || null);
  const saved = useRideData(tripId || null);
  const [progress, setProgress] = useState<SaveProgress | null>(null);
  const save = useSaveRideData(setProgress);

  // Live data (whatever is cached or reachable), then the trip's saved data underneath.
  const osmLive = useOsmPlaces(anchor?.here ?? null);
  const helpLive = useHelpPoints();
  const supplyLive = useSupplyReports();
  const netLive = useRideNetworkReports(anchor?.here ?? null);
  const s = saved.data ?? null;

  const routeLine = line.data ?? (live.data && live.data.route.length >= 2 ? live.data.route : null);

  const frame = useMemo(
    () => (anchor ? makeFrame(anchor.here, anchor.heading, routeLine) : null),
    [anchor, routeLine],
  );

  const { fuel, atm, fuelAll } = useMemo(() => {
    if (!frame) return { fuel: [], atm: [], fuelAll: [] };
    const osm = unionBy(osmLive.data, s?.osm, (p) => p.ref);
    const help = unionBy(helpLive.data, s?.helpPoints, (p) => p.id);
    const supply = unionBy(supplyLive.data, s?.supply, (r) => `${reportKey(r)}|${r.observed_at}`);
    const points = mergeSupplies(help, osm, s?.mapbox ?? []);
    const latest = latestReports(supply);
    const pick = (kind: SupplyKind, max = 3): Hit[] =>
      ahead(frame, points.filter((p) => p.kind === kind))
        .map((p) => ({ ...p, latest: latest.get(p.key) ?? null }))
        .sort(byKmThenTrust)
        .slice(0, max);
    const fuelAll = pick("fuel", FINDER_MAX);
    return { fuel: fuelAll.slice(0, 3), atm: pick("atm"), fuelAll };
  }, [frame, osmLive.data, helpLive.data, supplyLive.data, s]);

  // What the saved trip holds, without the same pump counted once per source.
  const savedCounts = useMemo(() => {
    const merged = s ? mergeSupplies(s.helpPoints, s.osm, s.mapbox ?? []) : [];
    return { fuel: merged.filter((p) => p.kind === "fuel").length, atm: merged.filter((p) => p.kind === "atm").length };
  }, [s]);

  // Long stretches without fuel on the saved trip; null unless its data is complete (R1.35d).
  const fuelGaps = useMemo(() => (tripId ? rideFuelPlan(s, line.data) : null), [tripId, s, line.data]);
  const onSavedLine = frame?.mode === "route" && Boolean(line.data) && frame.line === line.data;
  const warning = onSavedLine && frame ? fuelWarning(fuelGaps, frame.alongHere, fuel[0] ?? null) : null;
  // One buzz per "last fuel" pump, so the rider looks down once.
  const buzzed = useRef(new Set<string>());
  const lastKey = warning?.type === "last" ? fuel[0]?.key : undefined;
  useEffect(() => {
    if (!lastKey || buzzed.current.has(lastKey)) return;
    buzzed.current.add(lastKey);
    buzz("alert");
  }, [lastKey]);

  const network = useMemo(() => unionBy(netLive.data, s?.network, (r) => r.id), [netLive.data, s]);

  // "Ready" once something has answered: live data, or a saved trip, or we're offline with nothing more coming.
  const settled = (q: { isLoading: boolean }) => !q.isLoading;
  // Don't wait on OpenStreetMap (it can take a while): show riders' places, and OSM joins when it answers.
  const supplyReady = Boolean(s) || !online || settled(helpLive);
  const osmState: SupplyTileProps["osm"] =
    s || osmLive.data
      ? "ok"
      : !online
        ? "offline"
        : osmLive.isLoading
          ? "pending"
          : osmLive.isError
            ? "failed"
            : "ok";
  const signalReady = Boolean(s) || !online || settled(netLive);
  const usingSaved = Boolean(s) && (!online || osmLive.isError);

  const trip = trips.data?.find((t) => t.id === tripId) ?? null;
  // Where the trip is picked: Start my ride when signed in and not riding, else the "Your trip" box.
  const pickHere = inGroup || !user;

  // Fuel / Dhaba (R2.4, R1.46): the map and list under the buttons.
  const [params, setParams] = useSearchParams();
  // "?stop=lat,lng" from a rider's "suggests a stop" push: open the list with that place first.
  const suggested = parseStopParam(params.get("stop"));
  const [finder, setFinder] = useState<FinderKind | null>(() => (suggested ? "fuel" : null));
  const [selectedPlace, setSelectedPlace] = useState<string | null>(null);
  const foodLive = useOsmFood(anchor?.here ?? null, finder === "food" || Boolean(suggested));
  const food = useMemo<RidePlace[]>(
    () =>
      frame
        ? ahead(frame, foodLive.data ?? [])
            .slice(0, FINDER_MAX)
            .map((p) => ({ id: `osm:${p.ref}`, kind: "food", name: p.name, detail: p.detail, lat: p.lat, lng: p.lng, km: p.km }))
        : [],
    [frame, foodLive.data],
  );
  const fuelPlaces = useMemo<RidePlace[]>(
    () => fuelAll.map((p) => ({ id: p.key, kind: "fuel", name: p.name, detail: p.area ?? SOURCE_DETAIL[p.source], lat: p.lat, lng: p.lng, km: p.km })),
    [fuelAll],
  );
  const finderPlaces = useMemo<RidePlace[]>(() => {
    const list = finder === "food" ? food : finder === "fuel" ? fuelPlaces : [];
    if (!suggested) return list;
    // The suggested place: named if we know it (either list), placed first.
    const near = (p: RidePlace) => haversineKm(p, suggested) < 0.1;
    const known = [...fuelPlaces, ...food].find(near);
    const top: RidePlace = known ?? {
      id: `stop:${placeKey(suggested)}`,
      kind: finder ?? "fuel",
      name: "Suggested stop",
      detail: null,
      ...suggested,
      km: null,
    };
    return [{ ...top, detail: [top.detail, "Suggested by your group"].filter(Boolean).join(" · ") }, ...list.filter((p) => !near(p))];
  }, [finder, food, fuelPlaces, suggested]);
  const openFinder = (kind: FinderKind) => {
    buzz("tap");
    setSelectedPlace(null);
    setFinder((f) => (f === kind ? null : kind));
  };
  const closeFinder = () => {
    setFinder(null);
    setSelectedPlace(null);
    if (suggested) {
      params.delete("stop");
      setParams(params, { replace: true });
    }
  };
  const isLeader = Boolean(live.data && user && live.data.ownerId === user.id);
  // The pumps before a long stretch without fuel get an amber ring on the Fuel map (R1.35d).
  const lastFuelIds = useMemo(
    () =>
      new Set(
        fuelGaps
          ? fuelPlaces.filter((p) => fuelGaps.some((g) => g.before && haversineKm(g.before, p) < 0.15)).map((p) => p.id)
          : [],
      ),
    [fuelGaps, fuelPlaces],
  );

  // The group, drawn on the one map (R1.47); Ride together hands it up.
  const [groupMap, setGroupMap] = useState<GroupMapData | null>(null);
  // Open at the top, and go back up when a ride starts or is joined, so the map is the first thing seen.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);
  const toTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
  const mapLine = useMemo(() => groupMap?.route ?? routeLine ?? [], [groupMap?.route, routeLine]);
  // The road itself, for drawing (R1.48): the stored line is too sparse to sit on town streets.
  const drawLine = useRoadLine(mapLine);
  const showMap = isMapEngineConfigured && (mapLine.length >= 2 || Boolean(fix));

  // One line each for the ATM and Signal rows (R1.57b).
  const atmSummary =
    !supplyReady || !frame
      ? "Checking…"
      : atm[0]
        ? `${atm[0].name} · ${kmText(atm[0].km)} ${aheadWord(frame.mode)}`
        : osmState === "pending"
          ? "Checking OpenStreetMap…"
          : `None known within ${AHEAD_MAX_KM} km. Carry cash.`;
  const signalSummary = useMemo(() => {
    if (!signalReady || !frame) return { text: "Checking…", dead: false };
    const spots = frame.mode !== "nearby" ? signalAhead(frame, network) : [];
    const dead = spots.find((x) => x.dead);
    if (dead) return { text: `No signal ${kmText(dead.km)} ${aheadWord(frame.mode)}`, dead: true };
    const here = summarizeCoverage(network, frame.here).filter((c) => c.latest);
    if (here[0]) return { text: `Here: ${here.map((c) => `${c.label} ${signalLabel(c.latest!.signal).toLowerCase()}`).join(", ")}`, dead: false };
    return { text: "No reports near you", dead: false };
  }, [signalReady, frame, network]);

  // The live ride card (N4): the app's sharing notification, kept to what's on this screen.
  const ride = live.data ?? null;
  const rideTotal = useMemo(() => (ride && ride.route.length >= 2 ? lineLengthKm(ride.route) : null), [ride]);
  // Rounded to 100 m so a GPS wobble doesn't change the card.
  const hereKey = fix ? `${fix.lat.toFixed(3)},${fix.lng.toFixed(3)}` : "";
  const kmLeft = useMemo(() => {
    if (!ride || !rideTotal || !fix) return null;
    const hit = projectOntoRoute(fix, ride.route);
    return hit && hit.distanceKm <= CARD_ON_ROUTE_KM ? Math.max(0, rideTotal - hit.alongKm) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `fix` changes every fix; 100 m steps are enough
  }, [hereKey, ride, rideTotal]);
  const cardFuel = useMemo<RideCardFuel | null>(() => {
    if (!frame || frame.mode === "nearby") return null;
    if (!fuel[0]) return warning?.type === "gap" ? { type: "gap", remainingKm: warning.remainingKm } : null;
    return { type: "next", name: fuel[0].name, km: fuel[0].km, lastForKm: warning?.type === "last" ? warning.gapKm : null };
  }, [frame, fuel, warning]);
  const card = useMemo(
    () =>
      ride
        ? rideCard({
            rideTitle: ride.title,
            riders: members.data?.length ?? 1,
            kmLeft,
            totalKm: rideTotal,
            nextStop: groupMap?.nextStop ?? null,
            alerts: groupMap?.alerts ?? [],
            fuel: cardFuel,
          })
        : null,
    [ride, members.data?.length, kmLeft, rideTotal, groupMap?.nextStop, groupMap?.alerts, cardFuel],
  );
  const openSos = useCallback(() => setSosOpen(true), []);
  useRideCard(card, background === "on", openSos);

  const tripBox = (
    <section aria-label="Your trip" className="ride-card space-y-3 rounded-3xl p-4 sm:p-5">
      {pickHere ? (
        <label htmlFor="ride-trip" className="block">
          <RideCardTitle icon={Route} tone="trip" as="span">
            Your trip
          </RideCardTitle>
        </label>
      ) : (
        <RideCardTitle icon={CloudDownload} tone="trip">
          Offline data{trip ? ` · ${trip.title}` : ""}
        </RideCardTitle>
      )}
      {trips.data && trips.data.length > 0 ? (
        <>
          {pickHere && (
            <select
              id="ride-trip"
              value={tripId}
              onChange={(e) => {
                setTripId(e.target.value);
                save.reset();
              }}
              className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground"
            >
              <option value={NO_TRIP}>{inGroup ? "No offline trip: use the group's route" : "No trip: use my direction"}</option>
              {trips.data.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.from} → {t.to})
                </option>
              ))}
            </select>
          )}
          {trip && frame?.mode === "heading" && line.data && (
            <p className="text-sm text-muted-foreground">You're more than 5 km from this trip's route, so "ahead" follows your direction.</p>
          )}
          {trip && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {s
                  ? `Saved for offline ${formatDistanceToNow(new Date(s.savedAt), { addSuffix: true })}: ${count(savedCounts.fuel, "fuel stop")}, ${count(savedCounts.atm, "ATM")} and ${count(s.network.length, "signal report")} along the route.`
                  : "Not saved for offline yet. Save before you lose signal."}
                {s?.truncated && " Only the first ~750 km is saved."}
                {s && s.missedCells > 0 && ` OpenStreetMap missed ${s.missedCells} stretch${s.missedCells === 1 ? "" : "es"}; save again on good signal.`}
              </p>
              <Button
                type="button"
                variant={s ? "outline" : "default"}
                className="h-12 w-full text-base"
                disabled={!online || save.isPending}
                onClick={() => save.mutate(tripId)}
              >
                {save.isPending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <CloudDownload className="h-5 w-5" aria-hidden="true" />}
                {save.isPending
                  ? `Saving… ${progress ? `${progress.done} of ${progress.total}` : ""}`
                  : s
                    ? "Update saved data"
                    : "Save for this trip"}
              </Button>
              {!online && !s && <p className="text-sm text-muted-foreground">You need signal to save. Live data shows when you're back online.</p>}
              {save.isError && (
                <p className="text-sm text-danger" role="alert">
                  {(save.error as Error).message || "Couldn't save. Try again on good signal."}
                </p>
              )}
              <SaveMapButton owner={tripId} line={line.data} />
            </div>
          )}
        </>
      ) : trips.isLoading ? (
        <Skeleton className="h-12 w-full rounded-xl" />
      ) : (
        <p className="text-sm text-muted-foreground">
          No trips saved for offline. Plan a trip and tap "Save offline" in its trip tools so Ride Mode can follow your route and work
          with no signal.{" "}
          <Link to="/plan" className="font-medium text-primary underline underline-offset-2">
            Plan a trip
          </Link>
        </p>
      )}
    </section>
  );
  const privacyNote = (
    <p className="text-xs leading-relaxed text-muted-foreground">
      Ride Mode follows you only while this screen is open; it stops when you leave or lock your phone. Your movement isn't
      saved. Only an approximate area (about 5 km) is sent to OpenStreetMap, whose places are{" "}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline underline-offset-2">
        © OpenStreetMap contributors
      </a>{" "}
      and unchecked. Distances on a route are along the road; otherwise they're straight-line.
    </p>
  );

  return (
    <div className="ride-size min-h-screen bg-background pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] sm:pb-[env(safe-area-inset-bottom)]">
      <SEO title="Ride Mode — Ridgeloom" description="Next fuel, ATM and signal ahead while you ride, with SOS one tap away." />

      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[hsl(var(--ride-edge))] bg-background px-4 py-3">
        <Button asChild variant="ghost" size="sm" className="h-12 px-2 desk:h-11">
          <Link to="/road">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            Exit
          </Link>
        </Button>
        <h1 className="font-display text-xl font-semibold text-foreground">Ride Mode</h1>
        {/* End / Leave always in reach during a ride (R1.57b); else a spacer keeps the title centred. */}
        {live.data && user ? (
          <Suspense fallback={<span className="w-[72px]" aria-hidden="true" />}>
            <EndRideButton rideId={live.data.id} isOwner={live.data.ownerId === user.id} fix={fix} />
          </Suspense>
        ) : (
          <span className="w-[72px]" aria-hidden="true" />
        )}
      </header>

      <div className="mx-auto max-w-xl space-y-4 px-4 py-4">
        {/* Status */}
        <div className="flex flex-wrap gap-2 text-xs" role="status">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1",
              status === "tracking" ? "bg-forest/10 text-forest" : status === "starting" ? "bg-muted text-muted-foreground" : "bg-danger/10 text-danger",
            )}
          >
            <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            {status === "tracking"
              ? `Following you${fix ? ` (±${Math.round(fix.accuracy)} m)` : ""}`
              : status === "starting"
                ? "Finding you…"
                : status === "denied"
                  ? "Location is blocked"
                  : status === "off"
                    ? "Location is off"
                    : "Location isn't available"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
            <MonitorSmartphone className="h-3.5 w-3.5" aria-hidden="true" />
            {wake === "on" ? "Screen stays on" : "Screen may turn off"}
          </span>
          {(background === "on" || background === "starting") && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-forest/10 px-2.5 py-1 text-forest">
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              {background === "on" ? "Sharing with the screen off" : "Starting sharing…"}
            </span>
          )}
          {!online && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-travel-warning/10 px-2.5 py-1 text-travel-warning">
              <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
              {s ? "Offline: using saved trip data" : "Offline"}
            </span>
          )}
          {online && usingSaved && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-muted-foreground">Using saved trip data</span>
          )}
        </div>

        {(status === "denied" || status === "off" || status === "unavailable") && (
          <p className="rounded-2xl border border-danger/30 bg-danger/5 p-3 text-sm text-foreground">
            {status === "denied"
              ? isNative()
                ? "Ride Mode needs your location to know what's ahead. Allow location for Ridgeloom in your phone's settings, then reopen Ride Mode."
                : "Ride Mode needs your location to know what's ahead. Allow location for this site in your browser settings, then reopen Ride Mode."
              : status === "off"
                ? "Location is turned off on your phone. Turn it on, then reopen Ride Mode. SOS and 112 still work."
                : "Your phone isn't giving a location right now. Check that location is on. SOS and 112 still work."}
          </p>
        )}

        {/* RR4: phones that close background apps */}
        <SharingInterruptedNote />
        <KeepSharingCard active={background === "on"} />

        {(background === "stopped" || background === "failed") && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-travel-warning/30 bg-travel-warning/5 p-3 text-sm text-foreground">
            <p className="min-w-0 flex-1">
              {background === "stopped"
                ? "You stopped sharing from the notification. Your group and family see you only while Ride Mode is open."
                : "Your phone wouldn't keep sharing with the screen off. Your group and family see you only while Ride Mode is open."}
            </p>
            <Button type="button" size="sm" variant="outline" onClick={resumeBackground}>
              {background === "stopped" ? "Share with the screen off" : "Try again"}
            </Button>
          </div>
        )}

        {/* Emergency. On a phone it's pinned to the bottom, in thumb reach and never scrolled away (P11.8 B5c). */}
        <div
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 gap-3 border-t border-border bg-background px-4 pb-[max(env(safe-area-inset-bottom,0px),0.75rem)] pt-3 sm:static sm:border-0 sm:bg-transparent sm:p-0"
          data-testid="ride-emergency"
        >
          <Button
            type="button"
            onClick={() => {
              buzz("tap");
              setSosOpen(true);
            }}
            className="h-16 rounded-3xl bg-danger text-xl font-bold text-danger-foreground hover:bg-danger/90 sm:h-20"
          >
            <Siren className="h-7 w-7" aria-hidden="true" />
            SOS
          </Button>
          <Button asChild variant="outline" className="h-16 rounded-3xl border-2 border-danger/40 bg-background text-xl font-bold text-danger hover:bg-danger/10 sm:h-20">
            <a href="tel:112">
              <Phone className="h-6 w-6" aria-hidden="true" />
              Call 112
            </a>
          </Button>
        </div>

        {/* After a ride (R1.57c): arrived safe, what it was, and one tap to text home. */}
        {showSummary && (
          <Suspense fallback={null}>
            <RideSummaryCard summary={summary} />
          </Suspense>
        )}

        {/* At the destination (R1.57c): "Arrived safe?" */}
        {live.data && user && (
          <Suspense fallback={null}>
            <ArrivalNudge ride={live.data} isOwner={live.data.ownerId === user.id} iArrived={iArrived} fix={fix} />
          </Suspense>
        )}

        {/* Start my ride (R1.57a): when not in a ride, starting one comes first. */}
        {!inGroup &&
          (authLoading || (user && (liveId.isLoading || (liveId.data && live.isLoading))) ? (
            <Skeleton className="h-96 w-full rounded-3xl" />
          ) : user && !sharingOn ? (
            <section className="space-y-2 rounded-3xl border border-border bg-card p-4 sm:p-5" data-testid="sharing-paused">
              <h2 className="font-display text-2xl text-foreground">Ride sharing is paused for now</h2>
              <p className="text-sm text-muted-foreground">
                We switched it off for a short while to fix something. SOS, help nearby and what's ahead below all work as usual.
              </p>
            </section>
          ) : user ? (
            <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
              <StartRidePanel
                userId={user.id}
                myName={myName}
                online={online}
                packId={tripId}
                onPackChange={(id) => {
                  setTripId(id || NO_TRIP);
                  save.reset();
                }}
                onStarted={toTop}
              />
            </Suspense>
          ) : (
            <section className="space-y-3 rounded-3xl border border-primary/30 bg-card p-4 sm:p-5">
              <h2 className="font-display text-2xl text-foreground">Start my ride</h2>
              <p className="text-sm text-muted-foreground">
                Sign in to start a ride: your group sees you on the map, and family can follow along. What's ahead below works without signing in.
              </p>
              <Button asChild className="h-12 w-full text-base">
                <Link to={`/auth?redirect=${encodeURIComponent("/road/ride")}`}>Sign in to ride</Link>
              </Button>
            </section>
          ))}

        {/* The ride bar (R1.57b): what this ride is and its join code, right above the map. */}
        {live.data && user && (
          <Suspense fallback={<Skeleton className="h-[4.5rem] w-full rounded-3xl" />}>
            <RideBar
              ride={live.data}
              riders={members.data?.length ?? 1}
              here={fix ? { lat: fix.lat, lng: fix.lng } : null}
              userId={user.id}
              myName={myName}
              online={online}
            />
          </Suspense>
        )}

        {/* The one map (R1.47): route, you, the group, and the pumps or dhabas when a list is open. Taller in a ride (R1.57b). */}
        {isMapEngineConfigured && (
          <div className={cn("relative overflow-hidden rounded-3xl border border-border bg-muted", inGroup ? "h-[45vh] min-h-[300px]" : "h-[300px]")}>
            {showMap ? (
              <Suspense fallback={<Skeleton className="absolute inset-0" />}>
                <RideMap
                  route={drawLine}
                  previousRoute={groupMap?.previousRoute}
                  regroup={groupMap?.regroup ?? []}
                  riders={groupMap?.riders ?? []}
                  destinationName={groupMap?.destinationName}
                  myPosition={fix ? { lat: fix.lat, lng: fix.lng } : null}
                  places={finder ? finderPlaces : []}
                  selectedPlaceId={selectedPlace}
                  onPlaceSelect={setSelectedPlace}
                  lastFuelIds={finder === "fuel" ? lastFuelIds : undefined}
                  label="Ride map"
                  zoomButtons={false}
                />
              </Suspense>
            ) : (
              <p className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
                The map shows once your location is found.
              </p>
            )}
            {finder && finderPlaces.length > 0 && (
              <p className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-background/95 px-3 py-1.5 text-sm font-semibold text-foreground shadow">
                {finder === "fuel" ? <Fuel className="h-4 w-4" aria-hidden="true" /> : <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />}
                {finderPlaces.length} {finder === "fuel" ? (finderPlaces.length === 1 ? "fuel station" : "fuel stations") : finderPlaces.length === 1 ? "place to eat" : "places to eat"}
              </p>
            )}
          </div>
        )}

        {/* Quick finds (R2.4): pumps and dhabas ahead, inside the app; Google Maps is the fallback in the list. */}
        <div className="grid grid-cols-2 gap-3">
          {(["fuel", "food"] as const).map((k) => {
            const Icon = k === "fuel" ? Fuel : UtensilsCrossed;
            return (
              <Button
                key={k}
                type="button"
                variant="outline"
                aria-pressed={finder === k}
                onClick={() => openFinder(k)}
                className={cn(
                  "h-16 rounded-3xl border-2 text-lg font-semibold",
                  finder === k ? "border-primary bg-primary/15" : "border-[hsl(var(--ride-edge))] bg-[hsl(var(--ride-card))]",
                )}
              >
                <Icon className="h-6 w-6" aria-hidden="true" />
                {k === "fuel" ? "Fuel" : "Dhaba"}
              </Button>
            );
          })}
        </div>

        {finder && (
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-3xl" />}>
            <PlaceFinder
              kind={finder}
              places={finderPlaces}
              loading={!frame || (finder === "food" ? foodLive.isLoading : !supplyReady || osmState === "pending")}
              failed={finder === "food" ? foodLive.isError || !online : osmState === "failed" || osmState === "offline"}
              mode={frame?.mode ?? null}
              fix={fix}
              ride={live.data ?? null}
              isLeader={isLeader}
              selectedId={selectedPlace}
              onSelect={setSelectedPlace}
              onClose={closeFinder}
              lastFuelIds={finder === "fuel" ? lastFuelIds : undefined}
            />
          </Suspense>
        )}

        {osmState === "pending" && supplyReady && (fuel.length > 0 || atm.length > 0) && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Checking OpenStreetMap for more fuel and ATMs…
          </p>
        )}
        {osmState === "failed" && (fuel.length > 0 || atm.length > 0) && (
          <p className="text-sm text-muted-foreground">OpenStreetMap isn't answering right now, so only places riders added are shown.</p>
        )}
        <SupplyTile kind="fuel" hits={fuel} frame={frame} ready={supplyReady} osm={osmState} warning={warning} />
        <section aria-label="More ahead" className="ride-card divide-y divide-border overflow-hidden rounded-3xl">
          <AheadRow icon={Banknote} tone="atm" label="ATM" summary={atmSummary}>
            <SupplyTile kind="atm" hits={atm} frame={frame} ready={supplyReady} osm={osmState} bare />
          </AheadRow>
          <AheadRow icon={Signal} tone="signal" label="Signal" summary={signalSummary.text} alert={signalSummary.dead}>
            <SignalTile frame={frame} reports={network} ready={signalReady} bare />
          </AheadRow>
        </section>

        <Suspense fallback={<Skeleton className="h-40 w-full rounded-3xl" />}>
          <RideTogether fix={fix} online={online} tracking={status === "tracking"} onMapData={setGroupMap} onStarted={toTop} />
          <TellHome fix={fix} />
        </Suspense>

        {/* Trip and offline data (R1.57b): in a ride they live in Ride details, out of the way; out of one,
            Start my ride picks the trip and this shows its offline data (signed out, the picker is here). */}
        {inGroup ? (
          <button
            type="button"
            onClick={() => setDetailsOpen(true)}
            className="ride-card flex min-h-[4rem] w-full items-center gap-3 rounded-3xl px-4 py-3 text-left"
          >
            <RideCardTitle icon={CloudDownload} tone="trip" as="span" className="flex-1">
              Ride details
            </RideCardTitle>
            <span className="shrink-0 text-sm text-muted-foreground">{s ? "Saved offline" : "Offline data, trip"}</span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        ) : (
          <>
            {(!user || trip) && tripBox}
            {privacyNote}
          </>
        )}
      </div>

      <Sheet open={detailsOpen} onOpenChange={setDetailsOpen} title="Ride details" description="Your trip, what's saved for no signal, and what Ride Mode shares.">
        <div className="space-y-4 pb-2">
          {tripBox}
          {privacyNote}
        </div>
      </Sheet>

      <Sheet
        open={sosOpen}
        onOpenChange={setSosOpen}
        title="Get help now"
        description="Alert riders nearby with your location, call emergency services, or text someone where you are."
      >
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
          <SosPanel active={sosOpen} locate knownFix={fix ? { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy } : null} />
        </Suspense>
      </Sheet>
    </div>
  );
};

export default RideMode;
