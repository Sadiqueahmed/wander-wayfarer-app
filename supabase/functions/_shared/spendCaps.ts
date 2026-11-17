// Site-wide daily ceilings for paid edge functions (M1 prep: spend caps).
//
// Per-user limits (guard.ts dailyLimit) grow with the number of riders, and
// guest limits are per IP, which can be faked. These caps count every call to
// a paid function, from anyone, against one total per UTC day (resets 05:30 IST).
// Once a function hits its cap it answers 429 "busy" until the next day.
//
// Change a cap without redeploying: set the GLOBAL_DAILY_CAPS secret to JSON,
//   supabase secrets set GLOBAL_DAILY_CAPS='{"ai-itinerary":300,"translate":0}'
// Keys present replace the defaults below; 0 switches the feature off for the
// day (an emergency stop). Bad JSON is ignored and the defaults stay.
//
// Alerts: when a function's total for the day reaches 80% and 100% of its cap,
// one Sentry warning goes out (see guard.ts), so the owner gets an email before
// and when a feature stops.
//
// This file has no Deno or network code so the app's tests can import it.

/**
 * Defaults, sized for the closed beta (20–50 riders) and the providers' free
 * allowances as of 2026-11. A month of full days is 30× these numbers.
 *
 * Mapbox (free per month): temporary geocoding 100k, Directions 100k; the
 * Search Box allowance is unclear (published figures run 5k–50k), so suggest
 * and category search are kept low. compute-routes and road-traffic share the
 * Directions allowance.
 *
 * Gemini is paid per token. The itinerary is the long, costly call, so it gets
 * the lowest AI cap; the hard money limit lives in Google Cloud (docs/spend-caps.md).
 */
export const DEFAULT_GLOBAL_CAPS: Readonly<Record<string, number>> = {
  // Mapbox
  geocoding: 2500,
  "places-autocomplete": 600,
  "places-nearby": 200,
  "compute-routes": 1500,
  "road-traffic": 1000,
  // Gemini
  "ai-itinerary": 150,
  "ai-copilot": 300,
  "assistant-chat": 300,
  "ai-budget-breakdown": 100,
  "ai-recommend-destinations": 100,
  translate: 300,
};

/** The cap for `fn`, or null when the function has no site-wide cap. */
export function globalCapFor(fn: string, overrideJson?: string | null): number | null {
  const override = parseOverrides(overrideJson);
  if (fn in override) return override[fn];
  return fn in DEFAULT_GLOBAL_CAPS ? DEFAULT_GLOBAL_CAPS[fn] : null;
}

function parseOverrides(raw?: string | null): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isInteger(v) && v >= 0) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export type CapAlert = "warn" | "reached";

/**
 * Which alert, if any, the call that brought today's total to `count` should
 * send. Each fires exactly once a day: on the call that first reaches 80% and
 * on the call that first reaches the cap.
 */
export function capAlert(count: number, cap: number): CapAlert | null {
  if (cap <= 0) return null; // switched off on purpose: no alert storm
  if (count === cap) return "reached";
  const warnAt = Math.ceil(cap * 0.8);
  if (warnAt < cap && count === warnAt) return "warn";
  return null;
}
