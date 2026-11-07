/**
 * RouteIntelPanel — Sprint 3 route intelligence for /plan:
 *  - elevation profile with driving-day boundaries
 *  - day plan with "leave by" times (4:30 PM mountain rule / sunset)
 *  - High-altitude (AMS) warnings with acclimatization halt suggestions
 *  - vehicle capability warnings (season + altitude + gradient)
 *  - last fuel & cash radar (long stretches without pumps or ATMs)
 *  - scenic pull-overs & photo spots beside the road
 *  - 1-click GPX export
 * Alerts only appear when triggered (Contextual Disclosure).
 */
import { useRef, useState } from "react";
import {
  Mountain,
  Sunset,
  Car,
  Bike,
  Truck,
  Download,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Moon,
  Plus,
  Info,
  WifiOff,
  Fuel,
  Banknote,
  Camera,
  Droplets,
  Waves,
  MountainSnow,
  Trees,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useStays } from "@/hooks/useStays";
import { useNortheastEvents } from "@/hooks/useNortheastEvents";
import { withinCorridor } from "@/lib/geo/corridor";
import { eventsOnRoute, tripWindow } from "@/lib/events/routeOverlap";
import { formatEventDates } from "@/lib/events/lifecycle";
import { buildOfflinePack, packStops, type PackAlert } from "@/lib/offline/pack";
import { requestPersistence, savePack } from "@/lib/offline/store";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { RouteData, TripData, Waypoint } from "@/types";
import { useRouteIntel, useRouteScarcity, useScenicSpots } from "@/hooks/useRouteIntel";
import { SCENIC_LABELS, type ScenicKind, type ScenicSpot } from "@/lib/route-intel/scenic";
import { GAP_WARN_KM, describeGap, type ScarcityResult } from "@/lib/route-intel/scarcity";
import { isNightHalt } from "@/lib/geo/nightHalt";
import type { ProfilePoint } from "@/lib/route-intel/elevation";
import type { DrivingDay } from "@/lib/route-intel/days";
import type { HaltSuggestion } from "@/lib/route-intel/ams";
import { formatClock } from "@/lib/route-intel/daylight";
import { VEHICLE_LABELS, asVehicleKind, type VehicleKind } from "@/lib/route-intel/vehicle";
import { buildGpx, downloadGpx, gpxFilename } from "@/lib/route-intel/gpx";

const INK = "hsl(var(--foreground))";
const MUTED = "hsl(var(--muted-foreground))";
const FAINT = "hsl(var(--border))";
const AMBER = "hsl(var(--brand))";
const SERIOUS = "hsl(var(--danger))";
const WARNING = "hsl(var(--primary))";

const fmtM = (m: number) => `${Math.round(m).toLocaleString("en-IN")} m`;
const fmtKm = (km: number) => `${Math.round(km).toLocaleString("en-IN")} km`;
const fmtDur = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
};
const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const VEHICLE_ICONS: Record<VehicleKind, React.ElementType> = {
  car: Car,
  suv: Car,
  "4x4": Truck,
  bike: Bike,
  bus: Truck,
};

/* ─── Elevation profile (single series area, hover crosshair) ───
 * Shapes live in an SVG that stretches to the container (non-scaling 2px
 * strokes); labels and dots are HTML overlays so text stays legible on phones.
 * The SVG is H px tall, so y in viewBox units equals CSS px.
 */

const W = 600;
const H = 132;
const PAD = { l: 0, r: 0, t: 22, b: 18 };

const labelCls = "absolute text-[10px] font-mono tabular-nums leading-none whitespace-nowrap pointer-events-none";

function Dot({ leftPct, top, size }: { leftPct: number; top: number; size: number }) {
  return (
    <span
      className="absolute rounded-full pointer-events-none"
      style={{
        left: `${leftPct}%`,
        top,
        width: size,
        height: size,
        transform: "translate(-50%, -50%)",
        background: AMBER,
        boxShadow: "0 0 0 2px #FFFFFF",
      }}
    />
  );
}

function ElevationProfile({ profile, days }: { profile: ProfilePoint[]; days: DrivingDay[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const totalKm = profile[profile.length - 1].alongKm || 1;
  const maxE = Math.max(...profile.map((p) => p.elevM));
  const yMax = Math.max(500, Math.ceil((maxE * 1.12) / 500) * 500);
  const x = (km: number) => PAD.l + (km / totalKm) * (W - PAD.l - PAD.r);
  const y = (m: number) => PAD.t + (1 - Math.max(0, m) / yMax) * (H - PAD.t - PAD.b);
  const pct = (km: number) => (x(km) / W) * 100;

  const pts = profile.map((p) => `${x(p.alongKm).toFixed(1)},${y(p.elevM).toFixed(1)}`);
  const line = `M${pts.join("L")}`;
  const area = `M${x(0)},${y(0)}L${pts.join("L")}L${x(totalKm)},${y(0)}Z`;
  const peak = profile.reduce((a, b) => (b.elevM > a.elevM ? b : a));

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const km = ((e.clientX - rect.left) / rect.width) * totalKm;
    let best = 0;
    for (let i = 1; i < profile.length; i++) {
      if (Math.abs(profile[i].alongKm - km) < Math.abs(profile[best].alongKm - km)) best = i;
    }
    setHover(best);
  };

  const hp = hover != null ? profile[hover] : null;
  const hoverDay = hp ? days.find((d) => hp.alongKm >= d.startKm && hp.alongKm <= d.endKm) : null;
  const peakPct = pct(peak.alongKm);

  return (
    <div
      ref={boxRef}
      className="relative touch-none select-none"
      style={{ height: H }}
      onPointerMove={onMove}
      onPointerLeave={() => setHover(null)}
      role="img"
      aria-label={`Elevation profile: ${fmtKm(totalKm)}, highest point ${fmtM(maxE)}`}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden="true">
        {/* Recessive grid: top gridline + baseline */}
        <line x1={0} x2={W} y1={y(yMax)} y2={y(yMax)} stroke={FAINT} strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke={FAINT} vectorEffect="non-scaling-stroke" />
        {/* Day boundaries */}
        {days.slice(0, -1).map((d) => (
          <line
            key={d.index}
            x1={x(d.endKm)}
            x2={x(d.endKm)}
            y1={PAD.t}
            y2={y(0)}
            stroke={MUTED}
            strokeOpacity={0.35}
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={area} fill={AMBER} fillOpacity={0.12} />
        <path d={line} fill="none" stroke={AMBER} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {hp && (
          <line x1={x(hp.alongKm)} x2={x(hp.alongKm)} y1={PAD.t} y2={y(0)} stroke={INK} strokeOpacity={0.4} vectorEffect="non-scaling-stroke" />
        )}
      </svg>

      {/* Labels (HTML, constant size) */}
      <span className={labelCls} style={{ left: 0, top: y(yMax) - 13, color: MUTED }}>
        {fmtM(yMax)}
      </span>
      {days.slice(0, -1).map((d) => (
        <span key={d.index} className={labelCls} style={{ left: `calc(${pct(d.endKm)}% + 3px)`, top: PAD.t + 2, color: MUTED }}>
          D{d.index + 2}
        </span>
      ))}
      <span
        className={`${labelCls} font-semibold`}
        style={{
          left: `${peakPct}%`,
          top: y(peak.elevM) - 16,
          color: INK,
          transform: peakPct > 80 ? "translateX(calc(-100% - 6px))" : peakPct < 15 ? "translateX(6px)" : "translateX(-50%)",
          fontSize: 11,
        }}
      >
        {fmtM(peak.elevM)}
      </span>
      <Dot leftPct={peakPct} top={y(peak.elevM)} size={6} />
      <span className={labelCls} style={{ left: 0, top: H - 11, color: MUTED }}>
        0 km
      </span>
      <span className={labelCls} style={{ right: 0, top: H - 11, color: MUTED }}>
        {fmtKm(totalKm)}
      </span>

      {hp && (
        <>
          <Dot leftPct={pct(hp.alongKm)} top={y(hp.elevM)} size={9} />
          <div
            className="absolute pointer-events-none rounded-md px-2 py-1 text-[11px] font-mono tabular-nums whitespace-nowrap shadow-sm"
            style={{
              left: `${pct(hp.alongKm)}%`,
              top: 0,
              transform: pct(hp.alongKm) > 60 ? "translateX(calc(-100% - 8px))" : "translateX(8px)",
              background: INK,
              color: "hsl(var(--paper))",
            }}
          >
            km {Math.round(hp.alongKm)} · {fmtM(hp.elevM)}
            {hoverDay && <span style={{ opacity: 0.6 }}> · Day {hoverDay.index + 1}</span>}
          </div>
        </>
      )}
    </div>
  );
}

/* ─── Alert card ─── */

function Alert({
  tone,
  icon: Icon,
  title,
  children,
}: {
  tone: "serious" | "warning";
  icon: React.ElementType;
  title: string;
  children: React.ReactNode;
}) {
  const color = tone === "serious" ? SERIOUS : WARNING;
  return (
    <div
      className="rounded-xl p-3.5"
      style={{ background: tone === "serious" ? "hsl(var(--danger) / 0.06)" : "hsl(var(--primary) / 0.06)", border: `1px solid ${color}22` }}
    >
      <p className="flex items-center gap-2 text-sm font-semibold" style={{ color }}>
        <Icon className="h-4 w-4 shrink-0" />
        {title}
      </p>
      <div className="mt-1.5 text-xs leading-relaxed space-y-2" style={{ color: "hsl(var(--foreground) / 0.75)" }}>
        {children}
      </div>
    </div>
  );
}

/* ─── Last fuel & cash radar ─── */

function FuelCashRadar({ isLoading, error, result }: { isLoading: boolean; error: unknown; result: ScarcityResult | null }) {
  return (
    <div className="space-y-2.5 pt-4" style={{ borderTop: `1px solid ${FAINT}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 className="text-sm font-semibold" style={{ color: INK }}>
          Fuel &amp; cash
        </h4>
        {result && (
          <p className="text-[11px] font-mono tabular-nums" style={{ color: MUTED }}>
            {result.fuelCount} pumps · {result.atmCount} ATMs within 2 km
          </p>
        )}
      </div>

      {isLoading && (
        <p className="flex items-center gap-2 text-xs py-2" style={{ color: MUTED }}>
          <Loader2 className="h-4 w-4 animate-spin" /> Finding fuel stations and ATMs along the route…
        </p>
      )}

      {!!error && !isLoading && (
        <p className="flex items-start gap-2 text-xs rounded-lg p-3" style={{ background: "hsl(var(--foreground) / 0.04)", color: MUTED }}>
          <Info className="h-4 w-4 shrink-0" />
          Couldn't check fuel and ATMs along this route right now. Fill up and carry cash before hill sections.
        </p>
      )}

      {result &&
        (result.gaps.length === 0 ? (
          <p className="flex items-center gap-2 text-xs" style={{ color: "hsl(var(--safe))" }}>
            <CheckCircle2 className="h-4 w-4 shrink-0" /> Fuel and ATMs at least every {GAP_WARN_KM.fuel} km on this route.
          </p>
        ) : (
          result.gaps.map((g) => {
            const { title, detail } = describeGap(g);
            return (
              <Alert key={`${g.kind}-${Math.round(g.fromKm)}`} tone={g.tone} icon={g.kind === "fuel" ? Fuel : Banknote} title={title}>
                <p>{detail}</p>
              </Alert>
            );
          })
        ))}

      {result && (
        <p className="text-[10px] leading-relaxed" style={{ color: "hsl(var(--foreground) / 0.4)" }}>
          From Mapbox place listings within 2 km of the road. Small pumps and ATMs can be missing, and pumps in remote
          areas sometimes run dry, so top up whenever you can.
        </p>
      )}
    </div>
  );
}

/* ─── Scenic pull-overs & photo spots ─── */

const SCENIC_ICONS: Record<ScenicKind, typeof Camera> = {
  viewpoint: Camera,
  waterfall: Droplets,
  lake: Waves,
  pass: MountainSnow,
  valley: Trees,
};

const SCENIC_PREVIEW = 8;

function ScenicStops({ isLoading, error, spots }: { isLoading: boolean; error: unknown; spots: ScenicSpot[] | null }) {
  const [showAll, setShowAll] = useState(false);
  const shown = spots ? (showAll ? spots : spots.slice(0, SCENIC_PREVIEW)) : [];
  return (
    <div className="space-y-2.5 pt-4" style={{ borderTop: `1px solid ${FAINT}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 className="text-sm font-semibold" style={{ color: INK }}>
          Scenic stops
        </h4>
        {spots && spots.length > 0 && (
          <p className="text-[11px] font-mono tabular-nums" style={{ color: MUTED }}>
            {spots.length} beside the road · pinned on the map
          </p>
        )}
      </div>

      {isLoading && (
        <p className="flex items-center gap-2 text-xs py-2" style={{ color: MUTED }}>
          <Loader2 className="h-4 w-4 animate-spin" /> Finding viewpoints and waterfalls along the route…
        </p>
      )}

      {!!error && !isLoading && (
        <p className="flex items-start gap-2 text-xs rounded-lg p-3" style={{ background: "hsl(var(--foreground) / 0.04)", color: MUTED }}>
          <Info className="h-4 w-4 shrink-0" />
          Couldn't look up scenic spots along this route right now.
        </p>
      )}

      {spots && spots.length === 0 && (
        <p className="text-xs" style={{ color: MUTED }}>
          No listed viewpoints or waterfalls right beside this road. Local riders often know unlisted ones, so ask at your halts.
        </p>
      )}

      {shown.length > 0 && (
        <ul className="space-y-1">
          {shown.map((s) => {
            const Icon = SCENIC_ICONS[s.kind];
            const place = s.place && !s.name.toLowerCase().includes(s.place.toLowerCase()) ? s.place : null;
            return (
              <li key={s.id} className="flex items-start gap-2.5 rounded-lg px-2 py-1.5" style={{ background: "hsl(var(--foreground) / 0.025)" }}>
                <Icon className="h-4 w-4 mt-0.5 shrink-0" style={{ color: AMBER }} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate" style={{ color: INK }}>
                    {s.name}
                  </p>
                  <p className="text-[11px]" style={{ color: MUTED }}>
                    {SCENIC_LABELS[s.kind]}
                    {place ? ` · ${place}` : ""}
                    {s.source === "community" && (
                      <span className="inline-flex items-center gap-1 ml-1.5">
                        <Users className="h-3 w-3" aria-hidden />
                        {s.verified ? "Community, verified" : "Community-added, unverified"}
                      </span>
                    )}
                  </p>
                </div>
                <span className="text-[11px] font-mono tabular-nums shrink-0 pt-0.5" style={{ color: MUTED }}>
                  km {Math.round(s.alongKm)}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {spots && spots.length > SCENIC_PREVIEW && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="text-xs font-medium underline-offset-2 hover:underline" style={{ color: AMBER }}>
          {showAll ? "Show fewer" : `Show all ${spots.length}`}
        </button>
      )}

      {spots && spots.length > 0 && (
        <p className="text-[10px] leading-relaxed" style={{ color: "hsl(var(--foreground) / 0.4)" }}>
          From Mapbox place listings within 1.5 km of the road, plus waterfalls added by riders. Pull fully off the road to
          stop, and avoid halting on blind bends or below loose slopes.
        </p>
      )}
    </div>
  );
}

/* ─── Panel ─── */

interface Props {
  waypoints: Waypoint[];
  routeData: RouteData;
  durationMin: number | null;
  tripData: TripData;
  setTripData: React.Dispatch<React.SetStateAction<TripData>>;
  onAddHalt: (halt: { key: string; name: string; address: string; lat: number; lng: number }) => void;
  /** States on the route that need permits (ILP / PAP). */
  permitStates?: string[];
}

const RouteIntelPanel = ({ waypoints, routeData, durationMin, tripData, setTripData, onAddHalt, permitStates = [] }: Props) => {
  const navigate = useNavigate();
  const { stays } = useStays();
  const events = useNortheastEvents();
  const [savingOffline, setSavingOffline] = useState(false);
  const [overnightIds, setOvernightIds] = useState<Set<string>>(new Set());
  const { hasRoute, profile, isLoading, error, result } = useRouteIntel({
    routeData,
    durationMin,
    waypoints,
    overnightIds,
    startDate: tripData.startDate,
    vehicleType: tripData.vehicleType,
  });
  const scarcity = useRouteScarcity(routeData);
  const scenic = useScenicSpots(routeData);

  const vehicle = asVehicleKind(tripData.vehicleType);
  const VehicleIcon = VEHICLE_ICONS[vehicle];
  const stops = waypoints.filter((w) => w.type === "waypoint" && w.name.trim() && !(w.lat === 0 && w.lng === 0));

  const toggleOvernight = (id: string) =>
    setOvernightIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const exportGpx = () => {
    if (!routeData.coordinates || routeData.coordinates.length < 2) return;
    const gpx = buildGpx({ name: tripData.title, stops: waypoints, track: routeData.coordinates });
    downloadGpx(gpx, gpxFilename(tripData.title));
    toast.success("GPX downloaded", { description: "Import it into Garmin, Beeline or any GPS app." });
  };

  /** Snapshot everything a rider needs with zero signal into IndexedDB. */
  const saveOffline = async () => {
    const line = routeData.coordinates;
    if (!line || line.length < 2) return;
    setSavingOffline(true);
    try {
      const vehicleLabel = VEHICLE_LABELS[vehicle];
      const alerts: PackAlert[] = [];
      for (const w of result?.ams ?? []) {
        alerts.push({
          tone: "serious",
          title: `Day ${w.dayIndex + 1}: altitude sickness risk`,
          detail: `Sleeping at ${fmtM(w.elevM)} (+${fmtM(w.gainM)} vs the night before). ${
            w.suggestions.length ? `Acclimatize at ${w.suggestions.map((x) => x.name).join(" or ")}.` : ""
          }`.trim(),
        });
      }
      for (const d of result?.daylight.filter((x) => x.flag) ?? []) {
        alerts.push({
          tone: d.flag === "exceeds_daylight" ? "serious" : "warning",
          title: `Day ${d.dayIndex + 1}: ${d.flag === "exceeds_daylight" ? "too long for daylight" : "early start needed"}`,
          detail: `${fmtDur(d.driveMin)} of driving; sunset ${formatClock(d.sunsetMin)}. Leave by ${formatClock(d.leaveByMin)}.`,
        });
      }
      for (const v of result?.vehicle ?? []) {
        alerts.push({ tone: "warning", title: `${vehicleLabel}: ${v.title}`, detail: v.detail });
      }
      for (const g of scarcity.result?.gaps ?? []) {
        const { title, detail } = describeGap(g);
        alerts.push({ tone: g.tone, title: `${g.kind === "fuel" ? "Fuel" : "Cash"}: ${title}`, detail });
      }
      const trip = tripWindow(tripData, durationMin);
      if (trip) {
        for (const h of eventsOnRoute(events, line, trip.start, trip.end)) {
          alerts.push({
            tone: "info",
            title: `${h.event.name} (${formatEventDates(h.event)})`,
            detail: [h.event.venue, h.event.travel_notes].filter(Boolean).join(". "),
          });
        }
      }

      // Only real, verified stays with contact details; demo listings are never saved.
      const contacts = withinCorridor(
        stays.filter((x) => x.status === "verified" && (x.host_phone || x.host_whatsapp)),
        (x) => (x.latitude != null && x.longitude != null ? { lat: x.latitude, lng: x.longitude } : null),
        line,
        10,
      ).map(({ item: x }) => ({
        name: x.name,
        place: `${x.village}, ${x.state}`,
        phone: x.host_phone,
        whatsapp: x.host_whatsapp,
        note: x.host_name ? `Host: ${x.host_name}` : null,
      }));

      const stops = packStops(waypoints, isNightHalt, overnightIds);
      const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const pack = buildOfflinePack({
        id: [slug(tripData.title) || "trip", slug(stops[0]?.name ?? ""), slug(stops[stops.length - 1]?.name ?? "")].join("--"),
        title: tripData.title,
        vehicle: vehicleLabel,
        routeData,
        durationMin: durationMin ?? routeData.duration ?? 0,
        stops,
        days: (result?.days ?? []).map((d) => {
          const dl = result?.daylight.find((x) => x.dayIndex === d.index);
          return {
            day: d.index + 1,
            date: dl ? dl.date.toISOString().slice(0, 10) : null,
            fromKm: Math.round(d.startKm),
            toKm: Math.round(d.endKm),
            driveMin: Math.round(d.driveMin),
            sleepElevM: Math.round(d.endElevM),
            leaveBy: dl ? formatClock(dl.leaveByMin) : null,
            arriveBy: dl ? formatClock(dl.arriveByMin) : null,
            flagged: !!dl?.flag,
          };
        }),
        alerts,
        permits: permitStates,
        contacts,
        gpx: buildGpx({ name: tripData.title, stops: waypoints, track: line }),
      });
      await savePack(pack);
      await requestPersistence();
      toast.success("Saved for offline", {
        description: "Open it from Offline trips, even with no signal.",
        action: { label: "Open", onClick: () => navigate(`/offline?pack=${encodeURIComponent(pack.id)}`) },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save the trip offline.");
    } finally {
      setSavingOffline(false);
    }
  };

  const addHalt = (s: HaltSuggestion) => {
    onAddHalt({ key: s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name: `Night halt: ${s.name}`, address: s.address, lat: s.lat, lng: s.lng });
    toast.success(`${s.name} added as a night halt`, { description: "The plan below updates once the route recalculates." });
  };

  if (!hasRoute) return null;

  const flaggedDaylight = result?.daylight.filter((d) => d.flag) ?? [];
  const alertCount = (result?.ams.length ?? 0) + flaggedDaylight.length + (result?.vehicle.length ?? 0);

  return (
    <section
      className="rounded-2xl p-4 sm:p-5 space-y-4"
      style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--foreground) / 0.08)" }}
      aria-label="Route intelligence"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base" style={{ fontFamily: "'DM Serif Display', serif", color: INK }}>
            Route intelligence
          </h3>
          <p className="text-xs" style={{ color: MUTED }}>
            Altitude, daylight, vehicle, fuel, cash and scenic stops for this plan
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={vehicle} onValueChange={(v) => setTripData((p) => ({ ...p, vehicleType: v }))}>
            <SelectTrigger className="h-9 w-auto gap-2 rounded-lg text-xs bg-card" aria-label="Vehicle">
              <VehicleIcon className="h-3.5 w-3.5" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(VEHICLE_LABELS) as VehicleKind[]).map((k) => (
                <SelectItem key={k} value={k} className="text-xs">
                  {VEHICLE_LABELS[k]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <button
            onClick={exportGpx}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium bg-card"
            style={{ color: INK, border: `1px solid ${FAINT}` }}
          >
            <Download className="h-3.5 w-3.5" /> GPX
          </button>
          <button
            onClick={saveOffline}
            disabled={savingOffline}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium disabled:opacity-60"
            style={{ background: INK, color: "hsl(var(--paper))" }}
            title="Save route, day plan, warnings and contacts to this device"
          >
            {savingOffline ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <WifiOff className="h-3.5 w-3.5" />} Save offline
          </button>
        </div>
      </div>

      {isLoading && (
        <p className="flex items-center gap-2 text-xs py-6 justify-center" style={{ color: MUTED }}>
          <Loader2 className="h-4 w-4 animate-spin" /> Reading terrain along the route…
        </p>
      )}

      {error && !isLoading && (
        <p className="flex items-start gap-2 text-xs rounded-lg p-3" style={{ background: "hsl(var(--foreground) / 0.04)", color: MUTED }}>
          <Info className="h-4 w-4 shrink-0" />
          Couldn't load elevation data, so altitude, daylight and gradient checks are unavailable right now. GPX export
          still works.
        </p>
      )}

      {profile && result && (
        <>
          <ElevationProfile profile={profile} days={result.days} />

          {/* Overnight stops */}
          {stops.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] uppercase tracking-wider mr-1" style={{ color: MUTED }}>
                Overnight at
              </span>
              {stops.map((w) => {
                const locked = isNightHalt(w);
                const on = locked || overnightIds.has(w.id);
                return (
                  <button
                    key={w.id}
                    aria-pressed={on}
                    disabled={locked}
                    onClick={() => toggleOvernight(w.id)}
                    title={locked ? "Added as a night halt" : on ? "Overnight stop" : "Mark as overnight stop"}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium max-w-[200px] disabled:cursor-default"
                    style={{
                      background: on ? "hsl(var(--brand) / 0.12)" : "hsl(var(--card))",
                      color: on ? WARNING : MUTED,
                      border: `1px solid ${on ? "hsl(var(--brand) / 0.35)" : FAINT}`,
                    }}
                  >
                    <Moon className="h-3 w-3 shrink-0" />
                    <span className="truncate">{w.name.replace(/^Night halt:\s*/, "")}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Day plan (also the table view of the chart) */}
          <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${FAINT}`, background: "hsl(var(--card))" }}>
            <table className="w-full text-xs">
              <caption className="sr-only">Driving day plan</caption>
              <thead>
                <tr style={{ color: MUTED }} className="text-[10px] uppercase tracking-wider">
                  <th className="text-left font-medium px-3 py-2">Day</th>
                  <th className="text-right font-medium px-2 py-2">Drive</th>
                  <th className="text-right font-medium px-2 py-2 hidden sm:table-cell">Sleep at</th>
                  <th className="text-right font-medium px-3 py-2">Leave by</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {result.days.map((d) => {
                  const dl = result.daylight.find((x) => x.dayIndex === d.index);
                  const flagged = !!dl?.flag;
                  return (
                    <tr key={d.index} style={{ borderTop: `1px solid ${FAINT}`, background: flagged ? "hsl(var(--danger) / 0.05)" : undefined }}>
                      <td className="px-3 py-2 font-sans" style={{ color: INK }}>
                        <span className="font-semibold">Day {d.index + 1}</span>
                        {dl && <span style={{ color: MUTED }}> · {fmtDate(dl.date)}</span>}
                        <div className="text-[10px] font-mono" style={{ color: MUTED }}>
                          km {Math.round(d.startKm)}–{Math.round(d.endKm)}
                          {!d.endsAtChosenHalt && d.index < result.days.length - 1 && " · suggested split"}
                        </div>
                      </td>
                      <td className="text-right px-2 py-2" style={{ color: INK }}>{fmtDur(d.driveMin)}</td>
                      <td className="text-right px-2 py-2 hidden sm:table-cell" style={{ color: INK }}>{fmtM(d.endElevM)}</td>
                      <td className="text-right px-3 py-2" style={{ color: flagged ? SERIOUS : INK }}>
                        {dl ? formatClock(dl.leaveByMin) : "—"}
                        {dl && (
                          <div className="text-[10px]" style={{ color: MUTED }}>
                            arrive {formatClock(dl.arriveByMin)}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Contextual alerts */}
          {alertCount === 0 ? (
            <p className="flex items-center gap-2 text-xs" style={{ color: "hsl(var(--safe))" }}>
              <CheckCircle2 className="h-4 w-4" /> No altitude, daylight or vehicle concerns for this plan.
            </p>
          ) : (
            <div className="space-y-2.5">
              {result.ams.map((w) => (
                <Alert
                  key={`ams-${w.dayIndex}`}
                  tone="serious"
                  icon={Mountain}
                  title={w.kind === "rapid_ascent" ? `Day ${w.dayIndex + 1}: altitude sickness risk` : `Day ${w.dayIndex + 1}: sleeping too high, too fast`}
                >
                  <p>
                    {w.kind === "rapid_ascent"
                      ? `You'd go from sleeping below 1,200 m to sleeping at ${fmtM(w.elevM)} in one day (+${fmtM(w.gainM)}). Going straight from below 1,200 m to above 2,750 m is the classic trigger for acute mountain sickness.`
                      : `You'd sleep at ${fmtM(w.elevM)}, ${fmtM(w.gainM)} higher than the night before. Above 3,000 m, keep each night's sleeping altitude within 500 m of the last.`}
                  </p>
                  {w.suggestions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span style={{ color: MUTED }}>Acclimatize at</span>
                      {w.suggestions.map((s) => (
                        <button
                          key={s.name}
                          onClick={() => addHalt(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-card"
                          style={{ border: `1px solid ${FAINT}`, color: INK }}
                        >
                          <Plus className="h-3 w-3" /> {s.name} <span className="font-mono" style={{ color: MUTED }}>{fmtM(s.elevM)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </Alert>
              ))}

              {flaggedDaylight.map((d) => (
                <Alert
                  key={`dl-${d.dayIndex}`}
                  tone={d.flag === "exceeds_daylight" ? "serious" : "warning"}
                  icon={Sunset}
                  title={
                    d.flag === "exceeds_daylight"
                      ? `Day ${d.dayIndex + 1}: too long for daylight`
                      : `Day ${d.dayIndex + 1}: early start needed`
                  }
                >
                  <p>
                    {fmtDur(d.driveMin)} of driving. Sunrise is {formatClock(d.sunriseMin)} and sunset {formatClock(d.sunsetMin)}
                    {d.mountain ? ", and on mountain roads you should be at your halt by 4:30 PM" : ""}.{" "}
                    {d.flag === "exceeds_daylight"
                      ? "This day can't be finished before dark. Add a night halt to split it."
                      : `Leave by ${formatClock(d.leaveByMin)} to arrive by ${formatClock(d.arriveByMin)}.`}
                  </p>
                </Alert>
              ))}

              {result.vehicle.map((v) => (
                <Alert key={`veh-${v.kind}`} tone="warning" icon={v.kind === "steep" ? Mountain : AlertTriangle} title={`${VEHICLE_LABELS[vehicle]}: ${v.title}`}>
                  <p>{v.detail}</p>
                </Alert>
              ))}
            </div>
          )}

          <p className="text-[10px] leading-relaxed" style={{ color: "hsl(var(--foreground) / 0.4)" }}>
            Elevation from Open-Meteo (~90 m terrain model), so peaks can read slightly low. Days assume your marked overnight
            stops, otherwise about 8 h of driving a day.
            {result.dateAssumed && " No start date set, so dates and sunset times assume today."} Altitude guidance follows
            common travel-medicine advice and isn't medical advice. Road conditions are seasonal estimates, so check pass status
            locally before high crossings.
          </p>
        </>
      )}

      {scarcity.enabled && <FuelCashRadar isLoading={scarcity.isLoading} error={scarcity.error} result={scarcity.result} />}
      {scenic.enabled && <ScenicStops isLoading={scenic.isLoading} error={scenic.error} spots={scenic.spots} />}
    </section>
  );
};

export default RouteIntelPanel;
