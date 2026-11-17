import { useEffect, useRef, useState } from "react";
import type { ProfilePoint } from "@/lib/route-intel/elevation";
import type { DrivingDay } from "@/lib/route-intel/days";
import { pickLabels, type RideLandmarks } from "@/lib/route-intel/landmarks";
import { AMBER, FAINT, INK, MUTED, SERIOUS, WARNING, fmtKm, fmtM } from "./theme";

/* ─── Elevation profile (single series area, hover crosshair) ───
 * Shapes live in an SVG that stretches to the container (non-scaling 2px
 * strokes); labels and dots are HTML overlays so text stays legible on phones.
 * The SVG is H px tall, so y in viewBox units equals CSS px.
 *
 * With `marks`, it becomes a ride profile: named passes, towns and stops on
 * the curve, and a lane underneath for ILP gates and stretches with no fuel.
 */

const W = 600;
const H = 132;
const PAD = { l: 0, r: 0, t: 22, b: 18 };
/** The lane under the chart for gates and no-fuel stretches. */
const LANE = 26;
/** The hover tooltip names a landmark or gate this close to the pointer. */
const HOVER_NEAR_KM = 4;

const labelCls = "absolute text-[11px] font-mono tabular-nums leading-none whitespace-nowrap pointer-events-none";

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

interface Props {
  profile: ProfilePoint[];
  days: DrivingDay[];
  marks?: RideLandmarks;
}

export default function ElevationProfile({ profile, days, marks }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [widthPx, setWidthPx] = useState(0);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    setWidthPx(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setWidthPx(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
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

  const landmarks = marks?.landmarks ?? [];
  const gates = marks?.gates ?? [];
  const noFuel = marks?.noFuel ?? [];
  const hasLane = gates.length > 0 || noFuel.length > 0;
  const pxPerKm = widthPx / totalKm;
  // A name whose label would collide with the peak's height label sits above it instead.
  const nearPeak = (l: { name: string; alongKm: number }) =>
    Math.abs(l.alongKm - peak.alongKm) * pxPerKm < (l.name.length * 6.5) / 2 + 36;
  const labelTop = (l: { name: string; alongKm: number; elevM: number }) =>
    Math.max(0, (nearPeak(l) ? y(peak.elevM) - 16 : y(l.elevM)) - 15);
  const labelled = widthPx > 0 ? pickLabels(landmarks, pxPerKm, labelTop) : [];
  const near = (km: number) => (hp ? Math.abs(km - hp.alongKm) <= HOVER_NEAR_KM : false);
  const hoverMark = landmarks.find((l) => near(l.alongKm));
  const hoverGate = gates.find((g) => near(g.alongKm));
  const hoverDry = hp ? noFuel.find((b) => hp.alongKm >= b.fromKm && hp.alongKm <= b.toKm) : null;
  const shift = (p: number) => (p > 85 ? "translateX(calc(-100% + 4px))" : p < 12 ? "translateX(-4px)" : "translateX(-50%)");
  // A day marker that would sit under the peak's "max …" label moves to the bottom of the chart.
  const peakLabel = (() => {
    const w = `max ${fmtM(peak.elevM)}`.length * 6.8;
    const px = (peakPct / 100) * widthPx;
    const [from, to] = peakPct > 80 ? [px - w - 6, px] : peakPct < 15 ? [px + 6, px + w + 6] : [px - w / 2, px + w / 2];
    return { from, to, high: y(peak.elevM) - 16 < PAD.t + 14 };
  })();
  const dayLabelTop = (km: number) => {
    const from = (pct(km) / 100) * widthPx + 3;
    const clash = widthPx > 0 && peakLabel.high && from < peakLabel.to && from + 20 > peakLabel.from;
    return clash ? y(0) - 14 : PAD.t + 2;
  };
  const toneOf = (b: { tone: string }) => (b.tone === "serious" ? SERIOUS : WARNING);
  const band = (tone: string) => ({ background: `color-mix(in srgb, ${tone} 28%, transparent)`, borderLeft: `2px solid ${tone}` });

  const spoken = [
    `Elevation profile: ${fmtKm(totalKm)}, highest point ${fmtM(maxE)}.`,
    landmarks.length > 0 && `On the way: ${landmarks.map((l) => `${l.name} ${fmtM(l.elevM)} at km ${Math.round(l.alongKm)}`).join(", ")}.`,
    gates.length > 0 && `ILP check gate${gates.length > 1 ? "s" : ""}: ${gates.map((g) => `${g.name} at km ${Math.round(g.alongKm)}`).join(", ")}.`,
    noFuel.length > 0 && `No fuel: ${noFuel.map((b) => `${fmtKm(b.lengthKm)} from km ${Math.round(b.fromKm)}`).join(", ")}.`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div>
    <div
      ref={boxRef}
      className="relative touch-none select-none"
      style={{ height: H + (hasLane ? LANE : 0) }}
      onPointerMove={onMove}
      onPointerLeave={() => setHover(null)}
      role="img"
      aria-label={spoken}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-x-0 top-0 w-full" style={{ height: H }} aria-hidden="true">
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
        <span key={d.index} className={labelCls} style={{ left: `calc(${pct(d.endKm)}% + 3px)`, top: dayLabelTop(d.endKm), color: MUTED }}>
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
        max {fmtM(peak.elevM)}
      </span>
      <Dot leftPct={peakPct} top={y(peak.elevM)} size={6} />

      {/* Named passes, towns and stops on the curve */}
      {landmarks.map((l) => (
        <span
          key={`dot-${l.name}-${l.alongKm}`}
          className="absolute rounded-full pointer-events-none"
          style={{ left: `${pct(l.alongKm)}%`, top: y(l.elevM), width: 5, height: 5, transform: "translate(-50%, -50%)", background: INK }}
        />
      ))}
      {labelled.map((l) => {
        const p = pct(l.alongKm);
        return (
          <span
            key={`label-${l.name}-${l.alongKm}`}
            className={`${labelCls} font-sans ${l.kind === "pass" ? "font-semibold" : ""}`}
            style={{ left: `${p}%`, top: labelTop(l), color: INK, transform: shift(p) }}
          >
            {l.name}
          </span>
        );
      })}

      {/* Lane: no-fuel stretches and ILP gates */}
      {hasLane && (
        <div className="absolute inset-x-0" style={{ top: H + 4, height: LANE - 6 }} aria-hidden="true">
          {noFuel.map((b) => {
            const left = pct(b.fromKm);
            const width = Math.max(0.8, pct(b.toKm) - left);
            const px = (width / 100) * widthPx;
            return (
              <span
                key={`fuel-${b.fromKm}`}
                className="absolute inset-y-0 flex items-center justify-center overflow-hidden rounded text-[11px] font-medium whitespace-nowrap"
                style={{ left: `${left}%`, width: `${width}%`, color: toneOf(b), ...band(toneOf(b)) }}
              >
                {px > 100 ? <>No fuel · {fmtKm(b.lengthKm)}</> : px > 52 ? "No fuel" : null}
              </span>
            );
          })}
          {gates.map((g) => {
            const p = pct(g.alongKm);
            return (
              <span
                key={`gate-${g.name}`}
                className="absolute inset-y-0 flex items-center rounded px-1 text-[11px] font-semibold leading-none"
                style={{ left: `${p}%`, transform: shift(p), background: INK, color: "hsl(var(--paper))" }}
              >
                ILP
              </span>
            );
          })}
        </div>
      )}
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
            {hoverMark && <span className="font-sans font-semibold"> · {hoverMark.name}</span>}
            {hoverGate && <span className="font-sans"> · ILP gate, {hoverGate.name}</span>}
            {hoverDry && <span className="font-sans"> · no fuel for {fmtKm(hoverDry.lengthKm)}</span>}
          </div>
        </>
      )}
    </div>
    {hasLane && (
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px]" style={{ color: MUTED }} aria-hidden="true">
        {gates.map((g) => (
          <li key={`gate-${g.name}`} className="inline-flex items-center gap-1.5">
            <span className="rounded px-1 font-semibold leading-tight" style={{ background: INK, color: "hsl(var(--paper))" }}>
              ILP
            </span>
            ILP check: {g.name}, km {Math.round(g.alongKm)}
          </li>
        ))}
        {noFuel.map((b) => (
          <li key={`fuel-${b.fromKm}`} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={band(toneOf(b))} />
            No fuel for {fmtKm(b.lengthKm)} from km {Math.round(b.fromKm)}
          </li>
        ))}
      </ul>
    )}
    </div>
  );
}
