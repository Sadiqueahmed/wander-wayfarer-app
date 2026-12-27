/**
 * The road (trip system T2b, v3 board 1, second screen): one altitude ribbon
 * for the whole trip, tap a day to open it: ride vs daylight (with a key, never
 * colour alone), the warnings, tonight's bed. Other days are one line each.
 *
 * The ribbon is a picture for thumbs; the day list below is the full record
 * and the way in for keyboards and screen readers.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BedDouble, Check, ChevronDown, Moon, Mountain, Snowflake, Sunrise } from "lucide-react";
import type { Trip } from "@/types";
import { routeProfileQuery } from "@/hooks/useRouteIntel";
import { rideLandmarks, pickLabels, type Landmark } from "@/lib/route-intel/landmarks";
import { clock, firstOpenDay, passHeight, roadLine, spareLabel, span, tripRoad, type RoadDay, type RoadWarning } from "@/lib/trips/tripRoad";
import type { ProfilePoint } from "@/lib/route-intel/elevation";
import { cn } from "@/lib/utils";

const TALL_H = 168;
const TALL_PAD = { t: 26, b: 34 };
/** Under this the whole trip is low ground: a short strip, not the tall picture. */
const LOW_M = 1000;
const LOW_H = 64;
const LOW_PAD = { t: 8, b: 30 };
const PRIMARY = "hsl(var(--primary))";
const MUTED = "hsl(var(--muted-foreground))";
const FAINT = "hsl(var(--border))";
const SAFE = "hsl(var(--safe))";

const m = (n: number) => (Math.round(n / 10) * 10).toLocaleString("en-IN");

/* ───────────────────────── Ribbon ───────────────────────── */

function Ribbon({
  profile,
  days,
  passes,
  selected,
  onSelect,
}: {
  profile: ProfilePoint[];
  days: RoadDay[];
  passes: Landmark[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const totalKm = profile[profile.length - 1].alongKm;
  const peak = Math.max(...profile.map((p) => p.elevM));
  // A plains trip gets a short strip on the same honest 0–1,000 m scale: flat stays flat, no empty box.
  const low = peak < LOW_M;
  const H = low ? LOW_H : TALL_H;
  const PAD = low ? LOW_PAD : TALL_PAD;
  const step = peak > 3000 ? 2000 : 1000;
  const yMax = Math.max(step, Math.ceil((peak + 300) / step) * step);
  const x = (km: number) => (totalKm > 0 ? (km / totalKm) * w : 0);
  const y = (e: number) => PAD.t + (1 - e / yMax) * (H - PAD.t - PAD.b);
  const base = H - PAD.b;

  const line = profile.map((p, i) => `${i ? "L" : "M"}${x(p.alongKm).toFixed(1)},${y(p.elevM).toFixed(1)}`).join("");
  const area = `${line}L${w},${base}L0,${base}Z`;
  const rides = days.filter((d) => !d.rest && d.fromKm != null && d.toKm != null);
  const labels = w > 0 ? pickLabels(passes, w / Math.max(1, totalKm), (l) => y(l.elevM)) : [];
  const grid = Array.from({ length: Math.floor(yMax / step) }, (_, i) => (i + 1) * step).filter((g) => g < yMax);

  return (
    <div ref={box} className="relative -mx-1 select-none" style={{ height: H }} data-testid="trip-road-ribbon">
      {w > 0 && (
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} className="absolute inset-0 overflow-visible" aria-hidden="true">
          {grid.map((g) => (
            <g key={g}>
              <line x1={0} x2={w} y1={y(g)} y2={y(g)} stroke={FAINT} strokeDasharray="2 4" />
              <text x={2} y={y(g) - 4} fontSize={10} fill={MUTED} className="tabular-nums">
                {g.toLocaleString("en-IN")} m
              </text>
            </g>
          ))}

          {/* One ride: nothing to pick between, so no shaded band. */}
          {rides.length > 1 && rides.map((d) =>
            d.id === selected ? (
              <rect key={d.id} x={x(d.fromKm!)} y={PAD.t - 8} width={Math.max(2, x(d.toKm!) - x(d.fromKm!))} height={base - PAD.t + 8} fill={PRIMARY} fillOpacity={0.12} rx={6} />
            ) : null,
          )}

          <path d={area} fill={PRIMARY} fillOpacity={0.16} />
          <path d={line} fill="none" stroke={PRIMARY} strokeWidth={2.25} strokeLinejoin="round" />
          <line x1={0} x2={w} y1={base} y2={base} stroke={FAINT} />

          {rides.slice(0, -1).map((d) => (
            <line key={`b-${d.id}`} x1={x(d.toKm!)} x2={x(d.toKm!)} y1={y(d.bedM ?? 0)} y2={base} stroke={MUTED} strokeOpacity={0.5} strokeDasharray="2 3" />
          ))}

          {labels.map((l) => (
            <g key={`p-${l.name}-${l.alongKm}`}>
              <circle cx={x(l.alongKm)} cy={y(l.elevM)} r={3.5} fill={PRIMARY} stroke="hsl(var(--background))" strokeWidth={2} />
              <text
                x={Math.min(w - 4, Math.max(4, x(l.alongKm)))}
                y={y(l.elevM) - 9}
                fontSize={11}
                fontWeight={600}
                fill="hsl(var(--foreground))"
                textAnchor={x(l.alongKm) < 40 ? "start" : x(l.alongKm) > w - 40 ? "end" : "middle"}
              >
                {l.name.replace(/\s+pass$/i, "")} {m(passHeight(l))}
              </text>
            </g>
          ))}

          {/* Tonight's bed at each day's end: filled when picked, an open ring when not. */}
          {days.map((d, i) =>
            !d.rest && d.toKm != null && i < days.length - 1 ? (
              <circle
                key={`bed-${d.id}`}
                cx={x(d.toKm)}
                cy={y(d.bedM ?? 0)}
                r={5}
                fill={d.bed ? SAFE : "hsl(var(--background))"}
                stroke={d.bed ? SAFE : PRIMARY}
                strokeWidth={2}
                strokeDasharray={d.bed ? undefined : "2.5 2"}
              />
            ) : null,
          )}

          {rides.map((d) => {
            const bw = x(d.toKm!) - x(d.fromKm!);
            const cx = x(d.fromKm!) + bw / 2;
            const sel = d.id === selected;
            return (
              <text key={`l-${d.id}`} x={cx} y={base + 15} fontSize={11} fontWeight={sel ? 700 : 500} fill={sel ? PRIMARY : MUTED} textAnchor="middle">
                {bw >= 44 ? `Day ${d.n}` : d.n}
              </text>
            );
          })}
        </svg>
      )}
      {/* Tap targets: the whole height of each day, at least 44 px wide where the days allow. */}
      {w > 0 &&
        rides.map((d) => (
          <button
            key={`t-${d.id}`}
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => onSelect(d.id)}
            className="absolute top-0 h-full"
            style={{ left: x(d.fromKm!), width: Math.max(1, x(d.toKm!) - x(d.fromKm!)) }}
          />
        ))}
    </div>
  );
}

/* ───────────────────────── Daylight bar ───────────────────────── */

const BAR_FROM = 5 * 60;
const BAR_TO = 20 * 60;
const pct = (min: number) => `${(Math.min(Math.max(min, BAR_FROM), BAR_TO) - BAR_FROM) / (BAR_TO - BAR_FROM) * 100}%`;
const HATCH = "repeating-linear-gradient(135deg, hsl(var(--muted-foreground) / 0.45) 0 3px, transparent 3px 6px)";
/** Daylight: a solid wash over the card, so the dark hatching doesn't show through. */
const DAY = "linear-gradient(hsl(var(--primary) / 0.3), hsl(var(--primary) / 0.3)), hsl(var(--card))";
/** Riding in the dark: dark stripes over the riding colour. */
const DARK_RIDE = "repeating-linear-gradient(135deg, hsl(var(--background) / 0.75) 0 3px, transparent 3px 6px), hsl(var(--primary))";
/** "6:02–5:08" (am/pm is plain on a day's light). */
const hm = (min: number) => clock(min).replace(/ [ap]m$/, "");

function DaylightBar({ day }: { day: RoadDay }) {
  const l = day.light!;
  const from = Math.max(l.leaveMin, BAR_FROM);
  const to = Math.min(l.arriveMin, BAR_TO);
  const rideLen = Math.max(1, to - from);
  const darkBefore = Math.max(0, Math.min(l.sunriseMin, to) - from);
  const darkAfter = Math.max(0, to - Math.max(l.sunsetMin, from));
  return (
    <div className="mt-3">
      <div className="relative h-3 overflow-hidden rounded-full" style={{ background: HATCH }} aria-hidden="true">
        <span
          className="absolute inset-y-0"
          style={{ left: pct(l.sunriseMin), width: `calc(${pct(l.sunsetMin)} - ${pct(l.sunriseMin)})`, background: DAY }}
        />
        <span
          className="absolute inset-y-[2px] overflow-hidden rounded-full bg-primary"
          style={{ left: pct(l.leaveMin), width: `calc(${pct(Math.min(l.arriveMin, BAR_TO))} - ${pct(l.leaveMin)})` }}
        >
          {/* Riding in the dark: the same bar, striped, so it can't pass for daylight. */}
          {darkBefore > 0 && <i className="absolute inset-y-0 left-0" style={{ width: `${(darkBefore / rideLen) * 100}%`, background: DARK_RIDE }} data-testid="trip-road-dark-ride" />}
          {darkAfter > 0 && <i className="absolute inset-y-0 right-0" style={{ width: `${(darkAfter / rideLen) * 100}%`, background: DARK_RIDE }} data-testid="trip-road-dark-ride" />}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.75rem] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2 w-3.5 rounded-sm bg-primary" aria-hidden="true" />
          Riding
        </span>
        {(darkBefore > 0 || darkAfter > 0) && (
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-3.5 rounded-sm" style={{ background: DARK_RIDE }} aria-hidden="true" />
            Riding in the dark
          </span>
        )}
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <i className="h-2 w-3.5 rounded-sm" style={{ background: DAY }} aria-hidden="true" />
          <span className="sr-only">Daylight from {clock(l.sunriseMin)} to {clock(l.sunsetMin)}</span>
          <span aria-hidden="true">
            Daylight {hm(l.sunriseMin)}–{hm(l.sunsetMin)}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2 w-3.5 rounded-sm" style={{ background: HATCH }} aria-hidden="true" />
          Dark
        </span>
      </div>
    </div>
  );
}

/* ───────────────────────── Day rows ───────────────────────── */

const WARN_ICON: Record<RoadWarning["kind"], typeof AlertTriangle> = {
  dark: Moon,
  late: Moon,
  early: Sunrise,
  snow: Snowflake,
  altitude: Mountain,
};

function Bed({ day, last }: { day: RoadDay; last: boolean }) {
  if (day.bed) {
    return (
      <p className="flex items-start gap-2.5 text-[0.875rem] font-semibold" data-testid="trip-road-bed">
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {day.bed}
          {(day.bedFromHalt || day.bedM != null) && (
            <small className="block font-normal tabular-nums text-muted-foreground">
              {day.bedFromHalt
                ? `Your night halt in Plan${day.bedM != null ? ` · about ${m(day.bedM)} m` : ""}`
                : `Bed at about ${m(day.bedM!)} m`}
            </small>
          )}
        </span>
      </p>
    );
  }
  if (last || day.rest) return null;
  // Plan's own split ("Overnight near km 267") has no town to search: bedTown is null then.
  return (
    <div className="text-[0.875rem] font-semibold" data-testid="trip-road-bed">
      <p className="flex items-center gap-2.5 text-primary">
        <BedDouble className="h-4 w-4 shrink-0" aria-hidden="true" />
        No bed for tonight yet
      </p>
      {day.bedTown && (
        <Link
          to={`/stays?q=${encodeURIComponent(day.bedTown)}`}
          className="ml-[26px] inline-flex min-h-11 items-center text-primary underline underline-offset-4 [overflow-wrap:anywhere]"
        >
          Find stays in {day.bedTown}
        </Link>
      )}
    </div>
  );
}

function DayRow({ day, open, last, onToggle }: { day: RoadDay; open: boolean; last: boolean; onToggle: () => void }) {
  const l = day.light;
  const facts = [day.dateLabel, day.km > 0 ? `${Math.round(day.km).toLocaleString("en-IN")} km` : null, day.rideMin > 0 ? `${span(day.rideMin)} ride` : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className={cn("border-b border-border last:border-b-0", open && "-mx-3 rounded-[18px] border-b-0 bg-card px-3")}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-3 py-3.5 text-left">
        {/* Top-aligned: "Day N" and the icons sit on the title's first line, however long the title. */}
        <span className={cn("w-[52px] shrink-0 pt-[3px] text-[0.8125rem] font-bold leading-tight", open ? "text-primary" : "text-foreground")}>
          Day {day.n}
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-[0.95rem] font-semibold leading-snug [overflow-wrap:anywhere]">{day.title}</b>
          {facts && <small className="mt-0.5 block text-[0.8125rem] tabular-nums text-muted-foreground">{facts}</small>}
        </span>
        {!open && day.warnings.length > 0 && <AlertTriangle className="mt-[3px] h-4 w-4 shrink-0 text-primary" aria-label="Has a warning" />}
        {!open && day.bedOpen && <BedDouble className="mt-[3px] h-4 w-4 shrink-0 text-primary" aria-label="No bed yet" />}
        <ChevronDown className={cn("mt-[3px] h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open && (
        <div className="space-y-3 pb-4" data-testid="trip-road-day">
          {l && (
            <div>
              <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[0.95rem] font-semibold tabular-nums">
                <span>
                  {clock(l.leaveMin)} → {clock(l.arriveMin)}
                </span>
                <span className={cn("text-[0.875rem]", l.spareMin >= 60 ? "text-safe" : "text-primary")}>
                  {spareLabel(l.spareMin)}
                </span>
              </p>
              <DaylightBar day={day} />
            </div>
          )}
          {day.passes.length > 0 && (
            <p className="text-[0.84rem] text-muted-foreground">
              Over {day.passes.map((p) => `${p.name} (${m(p.elevM)} m)`).join(", ")}
            </p>
          )}
          {day.sights.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {day.sights.map((s) => (
                <li key={s} className="inline-flex min-h-8 items-center rounded-full border border-border px-3 text-[0.8125rem]">
                  {s}
                </li>
              ))}
            </ul>
          )}
          {day.warnings.map((w) => {
            const Icon = WARN_ICON[w.kind];
            return (
              <p key={w.kind} className="flex items-start gap-2.5 rounded-2xl bg-muted px-3.5 py-3 text-[0.84rem] leading-snug" role="note">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{w.text}</span>
              </p>
            );
          })}
          <Bed day={day} last={last} />
        </div>
      )}
    </li>
  );
}

/* ───────────────────────── The road ───────────────────────── */

export default function TripRoad({ trip }: { trip: Trip }) {
  const routeData = trip.trip_data?.routeData ?? {};
  const line = routeData.coordinates;
  const hasLine = !!line && line.length >= 2;
  const profileQ = useQuery(routeProfileQuery(routeData));
  const profile = profileQ.data && profileQ.data.length >= 2 ? profileQ.data : null;

  const passes = useMemo(
    () => (profile && line ? rideLandmarks({ profile, line }).landmarks.filter((l) => l.kind === "pass") : []),
    [profile, line],
  );
  const road = useMemo(
    () => tripRoad({
        dayPlans: trip.trip_data?.dayPlans,
        startDate: trip.start_date,
        profile,
        landmarks: passes,
        startLocation: trip.start_location,
        endLocation: trip.end_location,
      }),
    [trip.trip_data?.dayPlans, trip.start_date, profile, passes, trip.start_location, trip.end_location],
  );

  const [open, setOpen] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const current = touched ? open : (open ?? firstOpenDay(road));
  const select = (id: string) => {
    setTouched(true);
    setOpen((o) => ((touched ? o : current) === id ? null : id));
  };
  const pick = (id: string) => {
    setTouched(true);
    setOpen(id);
  };

  const sub = roadLine(road);

  return (
    <section data-testid="trip-road" aria-labelledby="trip-road-title">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 id="trip-road-title" className="font-display text-xl">
          The road
        </h2>
        <Link to={`/plan?trip=${trip.id}`} className="-mr-2 inline-flex h-11 items-center px-2 text-[0.875rem] font-semibold text-primary">
          Edit in Plan
        </Link>
      </div>
      {sub && (
        <p className="-mt-2 text-[0.8125rem] tabular-nums text-muted-foreground">
          {sub}
          {profile && road.top && ` · top ${road.top.name ? `${road.top.name}, ` : ""}${m(road.top.elevM)} m`}
          {profile && " · tap a day"}
        </p>
      )}

      {hasLine && profileQ.isLoading && <div className="mt-3 h-[168px] animate-pulse rounded-2xl bg-card" aria-label="Loading the road's heights" />}
      {profile && (
        <div className="mt-3">
          <Ribbon profile={profile} days={road.days} passes={passes} selected={current} onSelect={pick} />
          {road.top && road.top.elevM < LOW_M && (
            <p className="mt-1 text-[0.8125rem] text-muted-foreground" data-testid="trip-road-plains">
              Plains all the way · under {(Math.ceil((road.top.elevM + 1) / 100) * 100).toLocaleString("en-IN")} m
            </p>
          )}
          {/* The key only for what the ribbon shows: a bed at every ride's end but the trip's last. */}
          {(() => {
            const shown = road.days.filter((d, i) => !d.rest && d.toKm != null && i < road.days.length - 1);
            const picked = shown.some((d) => d.bed);
            const open = shown.some((d) => !d.bed);
            if (!picked && !open) return null;
            return (
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[0.75rem] text-muted-foreground" aria-hidden="true">
                {picked && (
                  <span className="inline-flex items-center gap-1.5">
                    <i className="h-2.5 w-2.5 rounded-full bg-safe" />
                    Bed picked
                  </span>
                )}
                {open && (
                  <span className="inline-flex items-center gap-1.5">
                    <i className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-primary" />
                    No bed yet
                  </span>
                )}
              </p>
            );
          })()}
        </div>
      )}
      {hasLine && profileQ.isError && (
        <p className="mt-2 text-[0.8125rem] text-muted-foreground">The height picture loads when you have signal. Your days are below.</p>
      )}

      <ol className="mt-3" data-testid="trip-days">
        {road.days.map((d, i) => (
          <DayRow key={d.id} day={d} open={current === d.id} last={i === road.days.length - 1} onToggle={() => select(d.id)} />
        ))}
      </ol>
    </section>
  );
}
