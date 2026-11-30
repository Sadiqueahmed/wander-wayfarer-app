/**
 * Places from OpenStreetMap, fetched live from the public Overpass API and
 * never stored: the app only keeps a point's ref (e.g. "node/123") when a
 * rider reports on it. Shown with credit to OpenStreetMap contributors and
 * labelled unverified.
 *  - Fuel stations and ATMs for the Fuel & Cash radar (P7.4).
 *  - Hospitals, clinics, mechanics and tyre shops for help points (P7.4b).
 *    Never their phone numbers: a number shows only once our team checks it.
 *
 * One query per grid cell fetches all of them. Overpass is a shared free
 * service (fair use: well under 10,000 requests a day), so queries are snapped
 * to a ~5 km grid and cached for hours. Results outside India are dropped.
 */
import { loadInIndia } from "@/lib/geo/india";
import { foodQuery, overpassQuery, type OsmQueryKind } from "../../supabase/functions/_shared/osmQuery";

// The query text is shared with the osm-overpass edge function.
export { FOOD_MAX, FOOD_RADIUS_KM, foodQuery, OSM_RADIUS_KM, overpassQuery, snapCenter } from "../../supabase/functions/_shared/osmQuery";

export type SupplyKind = "fuel" | "atm";
/** Matches help point kinds, so OSM places sit in the same lists. */
export type OsmHelpKind = "hospital" | "mechanic" | "puncture";
export type OsmKind = SupplyKind | OsmHelpKind;

export interface OsmPlace {
  /** "node/123" or "way/456". */
  ref: string;
  kind: OsmKind;
  name: string;
  lat: number;
  lng: number;
  open24h: boolean;
  /** What exactly it is, e.g. "Clinic", "Bike mechanic", "Tyre shop". Null for fuel and ATMs. */
  detail: string | null;
  /** emergency=yes / no on a hospital or clinic; null when OSM doesn't say. */
  emergency: boolean | null;
}

/**
 * The browser's fallback when the osm-overpass edge function can't answer
 * (R1.23): the main public instance, then a listed public mirror (both answer
 * CORS, checked 2026-11-09). Only the snapped ~5 km grid point is sent, never the
 * rider's exact position. On 2026-11-25 the main one was often full (fast
 * 502s) while the mirror answered, hence the race in `overpass()`.
 */
export const OSM_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";

/** Per-server time limit; the query itself asks Overpass for 15 s. */
export const OSM_TIMEOUT_MS = 18_000;
/** Head start each server gets before the next one is asked too (R1.21c). */
export const OSM_HEDGE_MS = 2_500;

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const clean = (s: string | undefined) => s?.replace(/\s+/g, " ").trim() || undefined;

/** The kind and, for help places, what exactly it is. Null for anything we don't show. */
function classify(tags: Record<string, string>): { kind: OsmKind; detail: string | null } | null {
  if (tags.amenity === "fuel") return { kind: "fuel", detail: null };
  if (tags.amenity === "atm" || (tags.amenity === "bank" && tags.atm === "yes")) return { kind: "atm", detail: null };
  if (tags.amenity === "hospital") return { kind: "hospital", detail: "Hospital" };
  if (tags.amenity === "clinic") return { kind: "hospital", detail: "Clinic" };
  if (tags.shop === "motorcycle_repair") return { kind: "mechanic", detail: "Bike mechanic" };
  if (tags.shop === "car_repair") return { kind: "mechanic", detail: "Car mechanic" };
  if (tags.shop === "tyres") return { kind: "puncture", detail: "Tyre shop" };
  return null;
}

function placeName(kind: OsmKind, detail: string | null, tags: Record<string, string>): string {
  const name = clean(tags.name);
  const brand = clean(tags.brand) ?? clean(tags.operator);
  if (kind === "fuel") return name ?? brand ?? "Fuel station";
  if (kind === "atm") {
    if (tags.amenity === "bank") return `${name ?? brand ?? "Bank"} ATM`;
    if (name) return name;
    return brand ? `${brand} ATM` : "ATM";
  }
  // An operator ("Government of Arunachal Pradesh") isn't a name for a clinic or garage.
  return name ?? detail ?? "Help point";
}

const emergencyTag = (v: string | undefined) => (v === "yes" ? true : v === "no" ? false : null);

/** Overpass JSON to our points. Skips anything without a position or of another kind. */
export function parseOverpass(json: unknown): OsmPlace[] {
  const elements = (json as { elements?: OverpassElement[] } | null)?.elements;
  if (!Array.isArray(elements)) return [];
  const out: OsmPlace[] = [];
  const seen = new Set<string>();
  for (const el of elements) {
    if ((el.type !== "node" && el.type !== "way") || typeof el.id !== "number") continue;
    const tags = el.tags ?? {};
    const what = classify(tags);
    if (!what) continue;
    const { kind, detail } = what;
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    const ref = `${el.type}/${el.id}`;
    if (seen.has(ref)) continue;
    seen.add(ref);
    out.push({
      ref,
      kind,
      name: placeName(kind, detail, tags),
      lat,
      lng,
      open24h: tags.opening_hours === "24/7",
      detail,
      emergency: kind === "hospital" ? emergencyTag(tags.emergency) : null,
    });
  }
  return out;
}

/** Live OSM places around a point, only those in India. Tries the next endpoint if one fails. */
export async function fetchOsmPlaces(center: { lat: number; lng: number }, signal?: AbortSignal): Promise<OsmPlace[]> {
  // Start loading the border alongside the request.
  const [places, inIndia] = await Promise.all([fetchOverpass(center, signal), loadInIndia()]);
  return places.filter(inIndia);
}

async function fetchOverpass(center: { lat: number; lng: number }, signal?: AbortSignal): Promise<OsmPlace[]> {
  return overpass("radar", center, parseOverpass, signal);
}

/** How long the edge function gets before the browser asks the servers itself. */
export const OSM_PROXY_TIMEOUT_MS = 24_000;

/**
 * Asks the osm-overpass edge function first (R1.23): it names Ridgeloom to
 * Overpass (browsers can't set a User-Agent, and overpass-api.de started
 * refusing them with 406 on 2026-11-30), tries more mirrors and keeps answers
 * in memory. If it fails, the browser asks the servers itself.
 */
async function overpass<T>(
  kind: OsmQueryKind,
  center: { lat: number; lng: number },
  parse: (json: unknown) => T[],
  signal?: AbortSignal,
): Promise<T[]> {
  if (signal?.aborted) throw signal.reason ?? new DOMException("Aborted", "AbortError");
  try {
    return parse(await viaProxy(kind, center, signal));
  } catch (e) {
    if (signal?.aborted) throw e;
  }
  const query = kind === "food" ? foodQuery(center) : overpassQuery(center);
  return overpassDirect(query, parse, signal);
}

async function viaProxy(kind: OsmQueryKind, center: { lat: number; lng: number }, signal?: AbortSignal): Promise<unknown> {
  const { supabase } = await import("@/integrations/supabase/client");
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  const stop = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("osm-overpass timed out")), OSM_PROXY_TIMEOUT_MS);
    onAbort = () => reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    if (signal?.aborted) onAbort();
    else signal?.addEventListener("abort", onAbort);
  });
  try {
    const call = supabase.functions.invoke("osm-overpass", { body: { kind, lat: center.lat, lng: center.lng } });
    const { data, error } = await Promise.race([call, stop]);
    if (error) throw error;
    if (!Array.isArray((data as { elements?: unknown } | null)?.elements)) throw new Error("osm-overpass bad answer");
    return data;
  } finally {
    clearTimeout(timer);
    if (onAbort) signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * Asks the servers in a staggered race (R1.21c): the first server gets a
 * short head start; if it hasn't answered by then, or fails sooner, the next
 * one is asked too. The first good answer wins and the others are cancelled.
 * Before, each server had 35 s on its own, so a stuck main server held up the
 * radar for half a minute or more.
 */
async function overpassDirect<T>(query: string, parse: (json: unknown) => T[], signal?: AbortSignal): Promise<T[]> {
  if (signal?.aborted) throw signal.reason ?? new DOMException("Aborted", "AbortError");
  const body = new URLSearchParams({ data: query });
  const controllers: AbortController[] = [];
  const timers: ReturnType<typeof setTimeout>[] = [];
  const cancelAll = () => controllers.forEach((c) => c.abort());
  signal?.addEventListener("abort", cancelAll);

  try {
    return await new Promise<T[]>((resolve, reject) => {
      let next = 0;
      let failed = 0;
      let done = false;
      let lastError: unknown = null;

      const launch = () => {
        if (done || next >= OSM_ENDPOINTS.length) return;
        const url = OSM_ENDPOINTS[next++];
        const ctrl = new AbortController();
        controllers.push(ctrl);
        timers.push(setTimeout(() => ctrl.abort(), OSM_TIMEOUT_MS));
        // Not answered yet: ask the next server as well.
        timers.push(setTimeout(launch, OSM_HEDGE_MS));
        fetch(url, { method: "POST", body, signal: ctrl.signal })
          .then(async (res) => {
            if (!res.ok) throw new Error(`Overpass ${res.status}`);
            return parse(await res.json());
          })
          .then(
            (rows) => {
              if (done) return;
              done = true;
              resolve(rows);
            },
            (e) => {
              if (done) return;
              if (signal?.aborted) {
                done = true;
                reject(e);
                return;
              }
              lastError = e;
              failed++;
              if (failed >= OSM_ENDPOINTS.length) {
                done = true;
                reject(lastError ?? new Error("Overpass unavailable"));
              } else {
                launch(); // Failed fast: don't wait out the head start.
              }
            },
          );
      };
      launch();
    });
  } finally {
    timers.forEach(clearTimeout);
    cancelAll();
    signal?.removeEventListener("abort", cancelAll);
  }
}

/* ------------------------------------------------------------------ */
/*  Food: dhabas, restaurants and tea stalls for Ride Mode (R2.4)      */
/* ------------------------------------------------------------------ */

/**
 * A place to eat. Fetched only when a rider opens Dhaba in Ride Mode, in its
 * own query: towns have hundreds of restaurants, and the radar's query (fuel,
 * ATMs, help) shouldn't carry them on every refresh.
 */
export interface FoodPlace {
  ref: string;
  name: string;
  lat: number;
  lng: number;
  /** "Dhaba", "Restaurant", "Tea stall"… */
  detail: string;
  open24h: boolean;
}

const DHABA_RE = /\bdhaba\b/i;

function foodDetail(tags: Record<string, string>): string {
  if (DHABA_RE.test(tags.name ?? "") || DHABA_RE.test(tags.cuisine ?? "")) return "Dhaba";
  if (tags.amenity === "cafe") return /tea|chai/i.test(`${tags.name ?? ""} ${tags.cuisine ?? ""}`) ? "Tea stall" : "Café";
  if (tags.amenity === "fast_food") return "Fast food";
  if (tags.amenity === "food_court") return "Food court";
  return "Restaurant";
}

export function parseFood(json: unknown): FoodPlace[] {
  const elements = (json as { elements?: OverpassElement[] } | null)?.elements;
  if (!Array.isArray(elements)) return [];
  const out: FoodPlace[] = [];
  const seen = new Set<string>();
  for (const el of elements) {
    if ((el.type !== "node" && el.type !== "way") || typeof el.id !== "number") continue;
    const tags = el.tags ?? {};
    if (!/^(restaurant|fast_food|cafe|food_court)$/.test(tags.amenity ?? "")) continue;
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    const ref = `${el.type}/${el.id}`;
    if (seen.has(ref)) continue;
    seen.add(ref);
    const detail = foodDetail(tags);
    out.push({ ref, name: clean(tags.name) ?? clean(tags.brand) ?? detail, lat, lng, detail, open24h: tags.opening_hours === "24/7" });
  }
  return out;
}

/** Places to eat around a point, only those in India. */
export async function fetchOsmFood(center: { lat: number; lng: number }, signal?: AbortSignal): Promise<FoodPlace[]> {
  const [places, inIndia] = await Promise.all([overpass("food", center, parseFood, signal), loadInIndia()]);
  return places.filter(inIndia);
}
