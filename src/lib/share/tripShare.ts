/**
 * Public trip share links (P4.5): /t/<slug>.
 *
 * No imports on purpose: the Netlify edge function (netlify/edge-functions/
 * trip-share.ts) runs this same file under Deno to write the link-preview tags.
 */

export const SHARE_BUCKET = "trip-share";

/** One stop as the share page sees it. */
export interface SharedStop {
  name: string;
  lat: number;
  lng: number;
  type: string;
}

export interface SharedDayItem {
  id: string;
  type: string;
  title: string;
  details?: string;
  time?: string;
  lat?: number;
  lng?: number;
  distanceKm?: number;
  durationMin?: number;
}

export interface SharedDay {
  id: string;
  items: SharedDayItem[];
  summary: { distanceKm: number; durationMin: number; estimatedCost: number };
}

/** What get_shared_trip() returns: the safe fields only (no dates, budget or travellers). */
export interface SharedTrip {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  vehicle_type: string | null;
  share_image: string | null;
  updated_at: string;
  distance_km: number | null;
  duration_min: number | null;
  route: { lat: number; lng: number }[];
  stops: SharedStop[];
  days: SharedDay[];
  author: { id: string; name: string | null; avatar_url: string | null } | null;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Check the RPC's JSON; null when it isn't a shared trip. Drops stops without coordinates. */
export function parseSharedTrip(raw: unknown): SharedTrip | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.slug !== "string" || typeof t.title !== "string" || typeof t.id !== "string") return null;
  const stops = (Array.isArray(t.stops) ? t.stops : []).filter(
    (s): s is SharedStop => !!s && isNum((s as SharedStop).lat) && isNum((s as SharedStop).lng) && !((s as SharedStop).lat === 0 && (s as SharedStop).lng === 0),
  );
  const route = (Array.isArray(t.route) ? t.route : []).filter(
    (p): p is { lat: number; lng: number } => !!p && isNum((p as { lat: number }).lat) && isNum((p as { lng: number }).lng),
  );
  const days = (Array.isArray(t.days) ? t.days : []).filter((d): d is SharedDay => !!d && Array.isArray((d as SharedDay).items));
  return {
    id: t.id,
    slug: t.slug,
    title: t.title,
    description: typeof t.description === "string" && t.description.trim() ? t.description : null,
    vehicle_type: typeof t.vehicle_type === "string" ? t.vehicle_type : null,
    share_image: typeof t.share_image === "string" ? t.share_image : null,
    updated_at: typeof t.updated_at === "string" ? t.updated_at : "",
    distance_km: isNum(t.distance_km) && t.distance_km > 0 ? t.distance_km : null,
    duration_min: isNum(t.duration_min) && t.duration_min > 0 ? t.duration_min : null,
    route,
    stops,
    days,
    author: t.author && typeof t.author === "object" ? (t.author as SharedTrip["author"]) : null,
  };
}

export const sharePath = (slug: string) => `/t/${slug}`;

/** The planner, filled with a copy of this shared trip. */
export const copySharedLink = (slug: string) => `/plan?shared=${encodeURIComponent(slug)}`;

/** The shared stops as planner waypoints: first is the start, last the end. */
export function sharedToWaypoints(t: Pick<SharedTrip, "slug" | "stops">) {
  const last = t.stops.length - 1;
  return t.stops.map((s, i) => ({
    id: i === 0 ? "start" : i === last ? "end" : `shared-${i}`,
    name: s.name,
    address: s.name,
    lat: s.lat,
    lng: s.lng,
    type: (i === 0 ? "start" : i === last ? "end" : "waypoint") as "start" | "end" | "waypoint",
  }));
}

/** "Over Sela Pass to Tawang!" → "over-sela-pass-to-tawang". */
export function slugify(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

/** A readable, hard-to-guess slug: the title plus 6 random characters. */
export function makeShareSlug(title: string, random: () => number = Math.random): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  let tail = "";
  for (let i = 0; i < 6; i++) tail += alphabet[Math.floor(random() * alphabet.length)];
  const base = slugify(title);
  return base ? `${base}-${tail}` : `trip-${tail}`;
}

/** Short hash (FNV-1a, base 36) of what the preview image shows, so it's redrawn only when that changes. */
export function shareFingerprint(parts: { title: string; stops: string[]; days: number; km: number | null }): string {
  const text = [parts.title, parts.stops.join("|"), parts.days, Math.round(parts.km ?? 0)].join("~");
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Distinct stop names in order: a loop's return to the start counts once. */
export function stopNames(stops: { name: string }[]): string[] {
  const names = stops.map((s) => s.name.trim()).filter(Boolean);
  return names.length > 1 && names[0] === names[names.length - 1] ? names.slice(0, -1) : names;
}

export const isLoop = (stops: { name: string }[]) =>
  stops.length > 2 && stops[0].name.trim() !== "" && stops[0].name.trim() === stops[stops.length - 1].name.trim();

/** "6 days · 938 km · 5 stops". */
export function shareStats(t: { days: unknown[]; distance_km: number | null; stops: { name: string }[] }): string {
  const parts: string[] = [];
  if (t.days.length) parts.push(`${t.days.length} ${t.days.length === 1 ? "day" : "days"}`);
  if (t.distance_km) parts.push(`${Math.round(t.distance_km).toLocaleString("en-IN")} km`);
  const n = stopNames(t.stops).length;
  if (n) parts.push(`${n} ${n === 1 ? "stop" : "stops"}`);
  return parts.join(" · ");
}

/** "Guwahati → Dirang → Tawang", shortened to the first and last few stops when it's long. */
export function routeLine(stops: { name: string }[], max = 5): string {
  const names = stopNames(stops).map((n) => n.split(",")[0].trim());
  if (isLoop(stops)) names.push(names[0]);
  if (names.length <= max) return names.join(" → ");
  return [...names.slice(0, max - 2), "…", ...names.slice(-1)].join(" → ");
}

export interface ShareMeta {
  title: string;
  description: string;
  url: string;
  image: string | null;
  imageAlt: string;
}

/** The link-preview text for one shared trip. */
export function shareMeta(t: SharedTrip, origin: string, imageUrl: string | null): ShareMeta {
  const stats = shareStats(t);
  const line = routeLine(t.stops);
  const by = t.author?.name ? ` Shared by ${t.author.name} on TripWeave.` : " Shared on TripWeave.";
  const lead = [stats, line].filter(Boolean).join(": ");
  return {
    title: `${t.title} · TripWeave`,
    description: `${lead ? `${lead}.` : "A Northeast India road trip."}${by}`,
    url: `${origin}${sharePath(t.slug)}`,
    image: imageUrl,
    imageAlt: `Route map of ${t.title}${line ? `: ${line}` : ""}`,
  };
}

export const publicImageUrl = (supabaseUrl: string, path: string) =>
  `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${SHARE_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;

const escapeAttr = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Rewrite index.html's head for one shared trip: title, description,
 * canonical, Open Graph and Twitter tags. Tags the page lacks are added
 * before </head>; the site-wide image stays when the trip has none.
 */
export function injectShareMeta(html: string, m: ShareMeta): string {
  let out = html;
  const set = (attr: "name" | "property", key: string, value: string) => {
    const tag = `<meta ${attr}="${key}" content="${escapeAttr(value)}" />`;
    const re = new RegExp(`<meta\\s+${attr}="${key.replace(/:/g, "\\:")}"[^>]*>`, "i");
    out = re.test(out) ? out.replace(re, () => tag) : out.replace(/<\/head>/i, () => `    ${tag}\n  </head>`);
  };
  out = out.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeAttr(m.title)}</title>`);
  set("name", "description", m.description);
  set("property", "og:title", m.title);
  set("property", "og:description", m.description);
  set("property", "og:type", "article");
  set("property", "og:url", m.url);
  set("name", "twitter:title", m.title);
  set("name", "twitter:description", m.description);
  if (m.image) {
    set("property", "og:image", m.image);
    set("property", "og:image:alt", m.imageAlt);
    set("name", "twitter:image", m.image);
  }
  const canonical = `<link rel="canonical" href="${escapeAttr(m.url)}" />`;
  out = /<link\s+rel="canonical"[^>]*>/i.test(out)
    ? out.replace(/<link\s+rel="canonical"[^>]*>/i, () => canonical)
    : out.replace(/<\/head>/i, () => `    ${canonical}\n  </head>`);
  return out;
}
