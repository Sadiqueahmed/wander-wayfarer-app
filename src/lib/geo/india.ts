/**
 * Is a point in India? Used to drop OpenStreetMap results from across the
 * border (P7.4b): within 40 km of Tawang, 22 of 23 OSM hospitals are in
 * Bhutan. Overpass can filter by country, but that took ~60 s a query, so the
 * check runs here against a simplified boundary (src/data/indiaBorder.ts).
 *
 * The boundary is accurate to roughly ±500 m, so a place right on the line
 * (Jaigaon and Phuentsholing, say) can go either way.
 */
type Ring = ReadonlyArray<readonly [number, number]>;
type Pt = { lat: number; lng: number };

interface IndexedRing {
  ring: Ring;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Even-odd ray cast. Rings are [lng, lat]. */
export function inRing(p: Pt, ring: Ring): boolean {
  const x = p.lng;
  const y = p.lat;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** A point-in-any-ring test with a bounding-box check first. */
export function makeInside(rings: ReadonlyArray<Ring>): (p: Pt) => boolean {
  const indexed: IndexedRing[] = rings.map((ring) => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    return { ring, minX, minY, maxX, maxY };
  });
  return (p) =>
    indexed.some(
      (r) => p.lng >= r.minX && p.lng <= r.maxX && p.lat >= r.minY && p.lat <= r.maxY && inRing(p, r.ring),
    );
}

let inIndia: Promise<(p: Pt) => boolean> | null = null;

/** Loads the boundary once (a separate chunk) and returns the test. */
export function loadInIndia(): Promise<(p: Pt) => boolean> {
  inIndia ??= import("@/data/indiaBorder")
    .then((m) => makeInside(m.INDIA_BORDER))
    .catch((e) => {
      inIndia = null; // try again next time (e.g. the chunk failed to load offline)
      throw e;
    });
  return inIndia;
}
