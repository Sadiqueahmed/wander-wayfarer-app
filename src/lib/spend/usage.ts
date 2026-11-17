import { DEFAULT_GLOBAL_CAPS } from "../../../supabase/functions/_shared/spendCaps";

export type UsageRow = { fn: string; day: string; count: number };

export type Provider = "Mapbox" | "Gemini";

export interface UsageLine {
  fn: string;
  label: string;
  provider: Provider;
  today: number;
  week: number;
  cap: number;
  /** Today's use as a share of the cap, 0–1. */
  share: number;
}

const LABELS: Record<string, [string, Provider]> = {
  geocoding: ["Place search and naming", "Mapbox"],
  "places-autocomplete": ["Search suggestions", "Mapbox"],
  "places-nearby": ["Nearby places", "Mapbox"],
  "compute-routes": ["Planner routes", "Mapbox"],
  "road-traffic": ["Road traffic", "Mapbox"],
  "ai-itinerary": ["AI itinerary", "Gemini"],
  "ai-copilot": ["Trip copilot", "Gemini"],
  "assistant-chat": ["Assistant chat", "Gemini"],
  "ai-budget-breakdown": ["AI budget", "Gemini"],
  "ai-recommend-destinations": ["AI suggestions", "Gemini"],
  translate: ["Translate", "Gemini"],
};

/**
 * One line per capped function: today's calls and the last 7 days', against
 * the default cap, busiest first. `today` is the UTC day (the caps' day).
 */
export function usageLines(rows: UsageRow[], today: string): UsageLine[] {
  return Object.entries(DEFAULT_GLOBAL_CAPS)
    .map(([fn, cap]) => {
      const mine = rows.filter((r) => r.fn === fn);
      const t = mine.find((r) => r.day === today)?.count ?? 0;
      const [label, provider] = LABELS[fn] ?? [fn, "Mapbox"];
      return {
        fn,
        label,
        provider,
        today: t,
        week: mine.reduce((sum, r) => sum + r.count, 0),
        cap,
        share: Math.min(1, t / cap),
      };
    })
    .sort((a, b) => b.share - a.share || b.week - a.week || a.label.localeCompare(b.label));
}

export const utcDay = (d: Date = new Date()) => d.toISOString().slice(0, 10);
