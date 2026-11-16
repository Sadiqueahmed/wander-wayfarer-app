// What leaves the browser for Sentry and analytics passes through here first (P10.2).
//
// Some paths hold secrets or point at one person: a trip share link (/t/...),
// a Tell home watch link (/watch/...), a ride join code, a user id. Those
// segments become a placeholder. Query strings and hashes are always dropped:
// they carry map tokens, Supabase filters (ids) and coordinates.
// Public content slugs (places, stays, stories, festivals) are kept.

const PRIVATE_SEGMENTS: [RegExp, string][] = [
  [/^\/t\/[^/]+/, "/t/[trip]"],
  [/^\/watch\/[^/]+/, "/watch/[link]"],
  [/^\/ride\/join\/[^/]+/, "/ride/join/[code]"],
  [/^\/user\/[^/]+/, "/user/[id]"],
  [/^\/community\/post\/[^/]+/, "/community/post/[id]"],
  [/^\/community\/(?!post\/)[^/]+/, "/community/[id]"],
  [/^\/host\/listings\/[^/]+/, "/host/listings/[id]"],
];

// Anything that looks like an id or token, in any path (UUIDs, long hex or random strings).
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const LONG_TOKEN = /(?<=\/)[A-Za-z0-9_-]{24,}(?=\/|$)/g;
// "26.1445,91.7362": coordinates in a path (e.g. map tiles or geocoding).
const COORDS = /-?\d{1,3}\.\d{2,},-?\d{1,3}\.\d{2,}/g;
// "/12/3115/1722.vector.pbf": a map tile's zoom/x/y says roughly where someone is looking.
const TILE = /\/\d{1,2}\/\d+\/\d+(?=[./@]|$)/g;

/** An app path with private segments replaced, and no query string or hash. */
export function scrubPath(path: string): string {
  let p = path.split(/[?#]/)[0] || "/";
  for (const [re, to] of PRIVATE_SEGMENTS) {
    if (re.test(p)) {
      p = p.replace(re, to);
      break;
    }
  }
  return p.replace(UUID, "[id]").replace(LONG_TOKEN, "[token]").replace(COORDS, "[coords]").replace(TILE, "/[tile]");
}

/**
 * A full URL, scrubbed the same way, for our pages and for other hosts
 * (Supabase, Mapbox, Open-Meteo): the path is scrubbed, the query string dropped.
 */
export function scrubUrl(url: string | undefined): string | undefined {
  if (!url) return url;
  try {
    const u = new URL(url, typeof window !== "undefined" ? window.location.origin : "https://localhost");
    return `${u.origin}${scrubPath(u.pathname)}`;
  } catch {
    return scrubPath(url);
  }
}
