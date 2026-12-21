/**
 * Tonight's low at each road stop (Stays S2). One free Open-Meteo request for
 * every stop, kept on the phone for 3 hours. With no signal, the last saved
 * lows are shown with their age; with nothing saved, nothing is shown.
 */

export const LOWS_KEY = "ridgeloom-road-lows";
export const LOWS_FRESH_MS = 3 * 60 * 60 * 1000;
/** Older than this, a saved low says nothing about tonight. */
export const LOWS_MAX_AGE_MS = 36 * 60 * 60 * 1000;

export interface SavedLows {
  /** Road id, so another road's lows are never shown. */
  road: string;
  /** °C, rounded, in stop order; null where the forecast had none. */
  lows: (number | null)[];
  savedAt: number;
}

export function readLows(road: string, now = Date.now()): SavedLows | null {
  try {
    const raw = localStorage.getItem(LOWS_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<SavedLows>;
    if (v.road !== road || !Array.isArray(v.lows) || typeof v.savedAt !== "number") return null;
    if (now - v.savedAt > LOWS_MAX_AGE_MS || v.savedAt > now + 60_000) return null;
    return { road, lows: v.lows.map((x) => (typeof x === "number" && Number.isFinite(x) ? x : null)), savedAt: v.savedAt };
  } catch {
    return null;
  }
}

export function saveLows(v: SavedLows): void {
  try {
    localStorage.setItem(LOWS_KEY, JSON.stringify(v));
  } catch {
    /* storage full or blocked: lows just aren't kept */
  }
}

export const isFresh = (v: SavedLows | null, now = Date.now()): boolean => !!v && now - v.savedAt < LOWS_FRESH_MS;

/** "just now", "40 min ago", "2 h ago". */
export function ageText(savedAt: number, now = Date.now()): string {
  const min = Math.max(0, Math.round((now - savedAt) / 60_000));
  if (min < 2) return "just now";
  if (min < 60) return `${min} min ago`;
  return `${Math.round(min / 60)} h ago`;
}

/** Open-Meteo answers one object for one place and an array for several. */
export function parseLows(json: unknown, count: number): (number | null)[] {
  const list = Array.isArray(json) ? json : [json];
  return Array.from({ length: count }, (_, i) => {
    const t = (list[i] as { daily?: { temperature_2m_min?: unknown[] } } | undefined)?.daily?.temperature_2m_min?.[0];
    return typeof t === "number" && Number.isFinite(t) ? Math.round(t) : null;
  });
}

export function lowsUrl(points: { lat: number; lng: number }[]): string {
  const lat = points.map((p) => p.lat).join(",");
  const lng = points.map((p) => p.lng).join(",");
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_min&forecast_days=1&timezone=auto`;
}
