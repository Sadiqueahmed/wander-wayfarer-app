/** View helpers for the road on /stays (Stays S2). */
import type { Road } from "@/data/roads";
import type { SavedLows } from "@/lib/roadLows";

export const stopAnchor = (i: number) => `road-stop-${i}`;

export const lowClass = "font-bold text-sky-700 dark:text-sky-300";

/** "3°" when we have tonight's low for that stop. */
export const lowAt = (lows: SavedLows | null | undefined, i: number): number | null => lows?.lows[i] ?? null;

/** Maps km and metres onto the SVG box. */
export function profileScale(road: Road, w: number, h: number) {
  const top = Math.max(...road.profile.map(([, m]) => m), road.pass.altM);
  const pad = 8;
  return {
    x: (km: number) => pad + (km / road.km) * (w - pad * 2),
    y: (m: number) => h - 14 - (m / top) * (h - 30),
  };
}

export const jumpToStop = (i: number) => document.getElementById(stopAnchor(i))?.scrollIntoView({ behavior: "smooth", block: "start" });

