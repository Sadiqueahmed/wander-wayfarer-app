/**
 * RouteOptions — compares the recommended route with Mapbox alternatives:
 * distance, hill-adjusted time, peak altitude, and "why take / why avoid"
 * reasons. Only rendered when there is more than one option.
 */
import { useQueries } from "@tanstack/react-query";
import { EARTH } from "@/lib/palette";
import { Check, ThumbsUp, TriangleAlert, Route as RouteIcon, Loader2 } from "lucide-react";
import type { RouteData } from "@/types";
import { routeProfileQuery } from "@/hooks/useRouteIntel";
import { routeMetrics, compareRoutes } from "@/lib/route-intel/compare";
import { parseTripDate } from "@/lib/route-intel/daylight";

export const ACTIVE_ROUTE_COLOR = EARTH.amber;
export const ALT_ROUTE_COLOR = EARTH.slate;

const INK = "hsl(var(--foreground))";
const MUTED = "hsl(var(--muted-foreground))";
const FAINT = "hsl(var(--border))";

const fmtDur = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
};

interface Props {
  options: RouteData[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  /** 1.5 on hill routes, matching the planner's adjusted duration. */
  durationFactor: number;
  startDate: string;
}

const RouteOptions = ({ options, selectedIndex, onSelect, durationFactor, startDate }: Props) => {
  const profiles = useQueries({ queries: options.map((o) => routeProfileQuery(o)) });
  if (options.length < 2) return null;

  const loadingElev = profiles.some((p) => p.isLoading);
  const date = parseTripDate(startDate) ?? new Date();
  const verdicts = compareRoutes(
    options.map((o, i) => routeMetrics(o, durationFactor, profiles[i]?.data)),
    [date.getUTCMonth() + 1],
  );

  return (
    <section aria-label="Route options" className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold" style={{ color: INK }}>
          {options.length} ways to get there
        </h3>
        {loadingElev && (
          <span className="flex items-center gap-1 text-[11px]" style={{ color: MUTED }}>
            <Loader2 className="h-3 w-3 animate-spin" /> Comparing terrain…
          </span>
        )}
      </div>

      <div className={`grid gap-2.5 ${options.length === 3 ? "lg:grid-cols-3" : "sm:grid-cols-2"}`} role="radiogroup">
        {verdicts.map((v, i) => {
          const active = i === selectedIndex;
          const m = v.metrics;
          const label = v.distinctVia.length > 0 ? `via ${v.distinctVia.slice(0, 2).join(", ")}` : m.roads || "Route";
          return (
            <button
              key={i}
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(i)}
              className="text-left rounded-xl p-3.5 transition-shadow hover:shadow-md flex flex-col gap-2.5"
              style={{
                background: "hsl(var(--card))",
                border: `1.5px solid ${active ? ACTIVE_ROUTE_COLOR : FAINT}`,
                boxShadow: active ? "0 0 0 3px hsl(var(--brand) / 0.12)" : undefined,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-1 w-5 rounded-full shrink-0"
                      style={{ background: active ? ACTIVE_ROUTE_COLOR : ALT_ROUTE_COLOR }}
                      aria-hidden="true"
                    />
                    <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: MUTED }}>
                      Route {String.fromCharCode(65 + i)}
                      {i === 0 && " · recommended"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold truncate" style={{ color: INK }} title={label}>
                    {label}
                  </p>
                </div>
                {active ? (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                    style={{ background: ACTIVE_ROUTE_COLOR, color: "#FFFFFF" }}
                  >
                    <Check className="h-3 w-3" /> Active
                  </span>
                ) : (
                  <span className="text-[11px] shrink-0 underline-offset-2" style={{ color: MUTED }}>
                    Use this
                  </span>
                )}
              </div>

              <dl className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
                <div>
                  <dt className="text-[11px] font-sans uppercase tracking-wider" style={{ color: MUTED }}>Distance</dt>
                  <dd style={{ color: INK }}>{Math.round(m.distanceKm).toLocaleString("en-IN")} km</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-sans uppercase tracking-wider" style={{ color: MUTED }}>Drive</dt>
                  <dd style={{ color: INK }}>{fmtDur(m.durationMin)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-sans uppercase tracking-wider" style={{ color: MUTED }}>Highest</dt>
                  <dd style={{ color: INK }}>{m.peakM != null ? `${Math.round(m.peakM).toLocaleString("en-IN")} m` : "…"}</dd>
                </div>
              </dl>

              {(v.pros.length > 0 || v.cons.length > 0) && (
                <ul className="space-y-1 text-xs leading-snug">
                  {v.pros.map((p) => (
                    <li key={p} className="flex items-start gap-1.5" style={{ color: "hsl(var(--safe))" }}>
                      <ThumbsUp className="h-3.5 w-3.5 mt-px shrink-0" />
                      <span style={{ color: INK }}>{p}</span>
                    </li>
                  ))}
                  {v.cons.map((c) => (
                    <li key={c} className="flex items-start gap-1.5" style={{ color: "hsl(var(--primary))" }}>
                      <TriangleAlert className="h-3.5 w-3.5 mt-px shrink-0" />
                      <span style={{ color: INK }}>{c}</span>
                    </li>
                  ))}
                </ul>
              )}

              {m.roads && v.distinctVia.length > 0 && v.distinctVia[0] !== m.roads && (
                <p className="flex items-center gap-1 text-[11px] truncate" style={{ color: MUTED }}>
                  <RouteIcon className="h-3 w-3 shrink-0" /> {m.roads}
                </p>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-[11px]" style={{ color: MUTED }}>
        Pick a route before adding stops. Alternatives are only available between a start and an end.
      </p>
    </section>
  );
};

export default RouteOptions;
