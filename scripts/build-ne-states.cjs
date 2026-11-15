#!/usr/bin/env node
/**
 * Rebuilds src/data/neStates.ts: the eight Northeast state boundaries, used by
 * the Passport (P8.2) to tell which state a trip stop or check-in is in.
 *
 * Source: OpenStreetMap admin_level=4 relations via polygons.openstreetmap.fr,
 * simplified there (0.004°, ~400 m), outer rings only, rounded to 3 decimals.
 *
 *   node scripts/build-ne-states.cjs            # downloads
 *   node scripts/build-ne-states.cjs <dir>      # reads <dir>/<relationId>.json
 */
const fs = require("fs");
const path = require("path");

const STATES = {
  AR: 2027346,
  AS: 2025886,
  MN: 2027869,
  ML: 2027521,
  MZ: 2029046,
  NL: 2027973,
  SK: 1791324,
  TR: 2026458,
};
const PARAMS = "0.004000-0.001000-0.001000";
const MIN_POINTS = 4; // drop slivers

async function load(id, dir) {
  if (dir) return JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), "utf8"));
  const base = "https://polygons.openstreetmap.fr";
  await fetch(`${base}/?id=${id}`); // makes the server build the polygon
  const res = await fetch(`${base}/get_geojson.py?id=${id}&params=${PARAMS}`);
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status}`);
  return res.json();
}

function outerRings(geo) {
  const geom = geo.type === "GeometryCollection" ? geo.geometries : [geo];
  const polys = geom.flatMap((g) => (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []));
  return polys
    .map((p) => p[0].map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]))
    .filter((r) => r.length >= MIN_POINTS);
}

(async () => {
  const dir = process.argv[2];
  const out = {};
  for (const [code, id] of Object.entries(STATES)) {
    out[code] = outerRings(await load(id, dir));
    console.log(code, id, out[code].length, "rings", out[code].reduce((a, r) => a + r.length, 0), "points");
  }
  const body = `/**
 * The eight Northeast state boundaries as outer rings of [lng, lat], for
 * lib/passport.ts (P8.2). Rebuild with scripts/build-ne-states.cjs.
 *
 * Source: OpenStreetMap admin_level=4 relations (${Object.entries(STATES).map(([c, i]) => `${c} ${i}`).join(", ")}),
 * via polygons.openstreetmap.fr (fetched ${new Date().toISOString().slice(0, 10)}), simplified to ~400 m,
 * holes dropped, rounded to 3 decimals. © OpenStreetMap contributors, ODbL.
 * Loaded lazily: only the Passport needs it.
 */
export type NeStateCode = ${Object.keys(STATES).map((c) => `"${c}"`).join(" | ")};

export const NE_STATE_BORDERS: Record<NeStateCode, ReadonlyArray<ReadonlyArray<readonly [number, number]>>> = ${JSON.stringify(out)};
`;
  const file = path.join(__dirname, "..", "src", "data", "neStates.ts");
  fs.writeFileSync(file, body);
  console.log("wrote", file, Math.round(body.length / 1024), "KB");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
