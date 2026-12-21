/**
 * The road by height (Stays S2): an altitude profile with a dot per stop, the
 * stops underneath with their stays and tonight's low, and, once that has
 * scrolled away on a phone, a slim strip of the stops that lights the one in
 * view. Lows only show when we have a real forecast (or a saved one, with its
 * age); never a made-up number.
 */
import { useEffect, useId, useState } from "react";
import type { Road, StopGroup } from "@/data/roads";
import type { SavedLows } from "@/lib/roadLows";
import { ageText } from "@/lib/roadLows";
import { jumpToStop, lowAt, lowClass, profileScale } from "@/lib/roadView";
import { cn } from "@/lib/utils";

export function AltitudeProfile({ road, active, height = 84 }: { road: Road; active?: number | null; height?: number }) {
  const W = 360;
  const H = height;
  const gid = useId().replace(/:/g, "");
  const { x, y } = profileScale(road, W, H);
  const line = road.profile.map(([k, m]) => `${x(k).toFixed(1)},${y(m).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Height along the ${road.name}: highest ${road.pass.name} at ${road.pass.altM.toLocaleString("en-IN")} m`}>
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="hsl(var(--primary))" stopOpacity="0.4" />
          <stop offset="1" stopColor="hsl(var(--primary))" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`${x(0)},${H - 14} ${line} ${x(road.km)},${H - 14}`} fill={`url(#${gid})`} />
      <polyline points={line} fill="none" stroke="hsl(var(--primary))" strokeWidth="2.5" strokeLinejoin="round" />
      <g fontSize="10" className="fill-muted-foreground">
        <text x={x(road.pass.km) + 7} y={y(road.pass.altM) + 4}>
          {road.pass.name} {road.pass.altM.toLocaleString("en-IN")} m
        </text>
        <text x={x(0)} y={H - 2}>
          {road.from}
        </text>
        <text x={x(road.km)} y={H - 2} textAnchor="end">
          km {road.km}
        </text>
      </g>
      {road.stops.map((s, i) => (
        <circle
          key={s.name}
          cx={x(s.km)}
          cy={y(s.altM)}
          r={i === active ? 6.5 : 4.5}
          strokeWidth="2.5"
          stroke="hsl(var(--primary))"
          fill={i === active ? "hsl(var(--primary))" : "hsl(var(--card))"}
        />
      ))}
    </svg>
  );
}

/** Phones: the road at the top of the list, then the stops with their stays and lows. */
export function RoadRail({
  road,
  groups,
  lows,
  active,
  railRef,
}: {
  road: Road;
  groups: StopGroup[];
  lows: SavedLows | null | undefined;
  active: number | null;
  railRef: React.Ref<HTMLDivElement>;
}) {
  const total = groups.reduce((n, g) => n + g.checked.length + g.listed.length, 0);
  const stale = lows && Date.now() - lows.savedAt > 3 * 60 * 60 * 1000;
  return (
    <div ref={railRef} className="rounded-2xl border border-border bg-card px-3.5 pb-2 pt-3 lg:hidden" data-testid="road-rail">
      <p className="mb-1 flex items-baseline justify-between gap-2 text-[0.82rem] text-muted-foreground">
        <span>
          <b className="font-semibold text-foreground">{road.name}</b> · {total} stays
        </span>
        {stale && <span className="text-xs">lows from {ageText(lows.savedAt)}</span>}
      </p>
      <AltitudeProfile road={road} active={active} />
      <StopCells road={road} groups={groups} lows={lows} active={active} />
    </div>
  );
}

function StopCells({ road, groups, lows, active, compact }: { road: Road; groups: StopGroup[]; lows: SavedLows | null | undefined; active: number | null; compact?: boolean }) {
  return (
    <ul className="mt-1 grid grid-cols-4 gap-1">
      {road.stops.map((s, i) => {
        const n = groups[i] ? groups[i].checked.length + groups[i].listed.length : 0;
        const low = lowAt(lows, i);
        return (
          <li key={s.name}>
            <button
              type="button"
              onClick={() => jumpToStop(i)}
              disabled={n === 0}
              aria-label={`${s.name}: ${n} stays${low != null ? `, tonight ${low}°C` : ""}`}
              className={cn(
                "flex w-full flex-col items-center rounded-xl px-0.5 text-center leading-tight transition-colors disabled:opacity-50",
                compact ? "min-h-11 justify-center py-1" : "min-h-12 py-1.5",
                i === active ? "bg-muted" : "hover:bg-muted/60",
              )}
            >
              <span className={cn("max-w-full truncate text-[0.8rem] font-semibold", i === active ? "text-primary" : "text-foreground")}>
                {s.name.replace(" & Sangti", "").replace(" valley", "")}
              </span>
              <span className="text-[0.7rem] text-muted-foreground tabular-nums">
                {compact ? null : `${n} · `}
                {low != null ? <span className={lowClass}>{low}°</span> : compact ? null : `${s.altM.toLocaleString("en-IN")} m`}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Phones: once the rail has scrolled away, a slim strip of the stops under the
 * top bar (fixed, so nothing on the page jumps when it appears).
 */
export function RoadStrip({
  road,
  groups,
  lows,
  active,
  railRef,
  app,
}: {
  road: Road;
  groups: StopGroup[];
  lows: SavedLows | null | undefined;
  active: number | null;
  railRef: React.RefObject<HTMLDivElement>;
  app: boolean;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = railRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => {
      // Only once the rail has gone up past the top, not while it's still below.
      setShown(!e.isIntersecting && e.boundingClientRect.top < 0);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [railRef]);
  // Off the road (no stop card on screen), the strip has nothing to say.
  if (!shown || active == null) return null;
  return (
    <div
      className={cn(
        "fixed inset-x-0 z-30 border-b border-border bg-background px-2 pb-1 shadow-sm lg:hidden",
        app ? "top-14" : "top-16",
      )}
      data-testid="road-strip"
    >
      <StopCells road={road} groups={groups} lows={lows} active={active} compact />
    </div>
  );
}
