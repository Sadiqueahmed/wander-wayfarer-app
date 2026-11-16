import { useRef, useState } from "react";
import type { ProfilePoint } from "@/lib/route-intel/elevation";
import type { DrivingDay } from "@/lib/route-intel/days";
import { AMBER, FAINT, INK, MUTED, fmtKm, fmtM } from "./theme";

/* ─── Elevation profile (single series area, hover crosshair) ───
 * Shapes live in an SVG that stretches to the container (non-scaling 2px
 * strokes); labels and dots are HTML overlays so text stays legible on phones.
 * The SVG is H px tall, so y in viewBox units equals CSS px.
 */

const W = 600;
const H = 132;
const PAD = { l: 0, r: 0, t: 22, b: 18 };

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

export default function ElevationProfile({ profile, days }: { profile: ProfilePoint[]; days: DrivingDay[] }) {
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
