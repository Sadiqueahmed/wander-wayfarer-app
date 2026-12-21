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
import { useMemo, useState } from "react";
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
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useStays } from "@/hooks/useStays";
import { useNortheastEvents } from "@/hooks/useNortheastEvents";
import { withinCorridor } from "@/lib/geo/corridor";
import { eventsOnRoute, tripWindow } from "@/lib/events/routeOverlap";
import { formatEventDates } from "@/lib/events/lifecycle";
import { buildOfflinePack, packStops, type PackAlert } from "@/lib/offline/pack";
import { requestPersistence, savePack } from "@/lib/offline/store";
import { track } from "@/lib/telemetry/analytics";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { RouteData, TripData, Waypoint } from "@/types";
import { useRouteIntel, useRouteScarcity, useScenicSpots } from "@/hooks/useRouteIntel";
import { describeGap } from "@/lib/route-intel/scarcity";
import { rideLandmarks } from "@/lib/route-intel/landmarks";
import { isNightHalt } from "@/lib/geo/nightHalt";
import type { HaltSuggestion } from "@/lib/route-intel/ams";
import { formatClock } from "@/lib/route-intel/daylight";
import { VEHICLE_LABELS, asVehicleKind, type VehicleKind } from "@/lib/route-intel/vehicle";
import { buildGpx, downloadGpx, gpxFilename } from "@/lib/route-intel/gpx";

import ElevationProfile from "./routeIntel/ElevationProfile";
import Alert from "./routeIntel/Alert";
import FuelCashRadar from "./routeIntel/FuelCashRadar";
import ScenicStops from "./routeIntel/ScenicStops";
import { FAINT, INK, MUTED, SERIOUS, WARNING, fmtDate, fmtDur, fmtM } from "./routeIntel/theme";
import { tripTitle } from "@/lib/planner/tripTitle";

const VEHICLE_ICONS: Record<VehicleKind, React.ElementType> = {
  car: Car,
  suv: Car,
  "4x4": Truck,
  bike: Bike,
  bus: Truck,
};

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
  /** Stops marked as overnight (shared with the Days tab). */
  overnightIds: ReadonlySet<string>;
  onToggleOvernight: (id: string) => void;
  /** The saved trip's id, so the offline pack knows its trip (T0.3). */
  tripId?: string | null;
}

const RouteIntelPanel = ({ waypoints, routeData, durationMin, tripData, setTripData, onAddHalt, permitStates = [], overnightIds, onToggleOvernight, tripId }: Props) => {
  const navigate = useNavigate();
  const { stays } = useStays();
  const events = useNortheastEvents();
  const [savingOffline, setSavingOffline] = useState(false);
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
  const scarcityGaps = scarcity.result?.gaps;
  const marks = useMemo(
    () =>
      profile && routeData.coordinates
        ? rideLandmarks({ profile, line: routeData.coordinates, stops, gaps: scarcityGaps })
        : undefined,
    // `stops` is rebuilt every render; its names and positions are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile, routeData.coordinates, scarcityGaps, stops.map((w) => `${w.name}@${w.lat},${w.lng}`).join("|")],
  );

  const toggleOvernight = onToggleOvernight;

  const exportGpx = () => {
    if (!routeData.coordinates || routeData.coordinates.length < 2) return;
    const gpx = buildGpx({ name: tripTitle(tripData.title, waypoints), stops: waypoints, track: routeData.coordinates });
    downloadGpx(gpx, gpxFilename(tripTitle(tripData.title, waypoints)));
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
        id: [slug(tripTitle(tripData.title, waypoints)) || "trip", slug(stops[0]?.name ?? ""), slug(stops[stops.length - 1]?.name ?? "")].join("--"),
        tripId,
        title: tripTitle(tripData.title, waypoints),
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
        gpx: buildGpx({ name: tripTitle(tripData.title, waypoints), stops: waypoints, track: line }),
      });
      await savePack(pack);
      track("offline_saved");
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
            <SelectTrigger className="h-10 w-auto gap-2 rounded-lg text-xs bg-card desk:h-9" aria-label="Vehicle">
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
            className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-xs font-medium bg-card desk:h-9"
            style={{ color: INK, border: `1px solid ${FAINT}` }}
          >
            <Download className="h-3.5 w-3.5" /> GPX
          </button>
          <button
            onClick={saveOffline}
            disabled={savingOffline}
            className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-xs font-medium disabled:opacity-60 desk:h-9"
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
          <ElevationProfile profile={profile} days={result.days} marks={marks} />

          {/* Overnight stops */}
          {stops.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs uppercase tracking-wider mr-1" style={{ color: MUTED }}>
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
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium max-w-[200px] disabled:cursor-default"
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
                <tr style={{ color: MUTED }} className="text-xs uppercase tracking-wider">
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
                        <div className="text-xs font-mono" style={{ color: MUTED }}>
                          km {Math.round(d.startKm)}–{Math.round(d.endKm)}
                          {!d.endsAtChosenHalt && d.index < result.days.length - 1 && " · suggested split"}
                        </div>
                      </td>
                      <td className="text-right px-2 py-2" style={{ color: INK }}>{fmtDur(d.driveMin)}</td>
                      <td className="text-right px-2 py-2 hidden sm:table-cell" style={{ color: INK }}>{fmtM(d.endElevM)}</td>
                      <td className="text-right px-3 py-2" style={{ color: flagged ? SERIOUS : INK }}>
                        {dl ? formatClock(dl.leaveByMin) : "—"}
                        {dl && (
                          <div className="text-xs" style={{ color: MUTED }}>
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-card"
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

          <p className="text-xs leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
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
