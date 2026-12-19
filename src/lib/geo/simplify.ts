/**
 * Shape-preserving line simplification (Douglas–Peucker), R1.48.
 *
 * Routes used to be thinned by keeping every Nth point, which on a 700 km
 * trip left one point every ~1.7 km: drawn with straight lines, the route cut
 * across town blocks and "flew" between roads. Douglas–Peucker keeps the
 * points where the road bends and drops the ones on straight stretches, so
 * the same point budget follows the road far more closely.
 */
import type { LatLng } from "@/types";

const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LNG_EQ = 111.32;

/** Points in local km (equirectangular around the line's middle latitude). */
function project(line: readonly LatLng[]): Array<[number, number]> {
  let lat0 = 0;
  for (const p of line) lat0 += p.lat;
  lat0 /= line.length || 1;
  const kx = KM_PER_DEG_LNG_EQ * Math.cos((lat0 * Math.PI) / 180);
  return line.map((p) => [p.lng * kx, p.lat * KM_PER_DEG_LAT]);
}

function segDist(p: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  const x = a[0] + t * dx - p[0];
  const y = a[1] + t * dy - p[1];
  return Math.sqrt(x * x + y * y);
}

/** Each point's Douglas–Peucker weight: the tolerance below which it's kept. Ends are Infinity. */
function weights(pts: Array<[number, number]>): Float64Array {
  const w = new Float64Array(pts.length);
  if (pts.length === 0) return w;
  w[0] = Infinity;
  w[pts.length - 1] = Infinity;
  const stack: Array<[number, number, number]> = [[0, pts.length - 1, Infinity]];
  while (stack.length > 0) {
    const [i, j, parent] = stack.pop()!;
    let best = -1;
    let at = -1;
    for (let k = i + 1; k < j; k++) {
      const d = segDist(pts[k], pts[i], pts[j]);
      if (d > best) {
        best = d;
        at = k;
      }
    }
    if (at < 0) continue;
    // A point can't outrank the split above it, so the weights nest.
    w[at] = Math.min(best, parent);
    stack.push([i, at, w[at]], [at, j, w[at]]);
  }
  return w;
}

/** The line with every point farther than `toleranceKm` from the simplified shape kept. */
export function simplifyLine<T extends LatLng>(line: readonly T[], toleranceKm: number): T[] {
  if (line.length <= 2) return [...line];
  const w = weights(project(line));
  return line.filter((_, i) => w[i] > toleranceKm);
}

/**
 * At most `max` points, chosen to keep the line's shape: the `max` points
 * with the highest Douglas–Peucker weight, both ends included, in order.
 */
export function simplifyToMax<T extends LatLng>(line: readonly T[], max: number): T[] {
  if (line.length <= max) return [...line];
  if (max < 2) return [line[0]];
  const w = weights(project(line));
  const order = Array.from(w.keys()).sort((a, b) => w[b] - w[a]);
  const keep = new Set(order.slice(0, max));
  return line.filter((_, i) => keep.has(i));
}
