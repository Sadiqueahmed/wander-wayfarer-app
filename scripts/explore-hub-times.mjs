#!/usr/bin/env node
/**
 * Road ride times from the 10 hub towns to every Explore place (Explore step 1).
 *
 *   node scripts/explore-hub-times.mjs
 *
 * Asks Mapbox's Matrix API (driving) once per hub, in chunks of 24 places, and
 * writes src/data/hubRoadTimes.json: { hubs: { Guwahati: { "<slug>": [km, minutes] } } }.
 * The app reads it, so a rider choosing a town costs no request. Run it again
 * after adding places; a place missing from the file falls back to the
 * straight-line estimate until then.
 *
 * Needs VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY and VITE_MAPBOX_TOKEN
 * (from .env). The token is URL-restricted, so requests carry the dev server's
 * Referer (MAPBOX_REFERER to change it).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Keep in step with CAFE_HUBS in src/lib/cafes.ts (a unit test checks the names match).
const HUBS = [
  { name: "Guwahati", lat: 26.1445, lng: 91.7362 },
  { name: "Shillong", lat: 25.5788, lng: 91.8933 },
  { name: "Kohima", lat: 25.6751, lng: 94.1086 },
  { name: "Imphal", lat: 24.817, lng: 93.9368 },
  { name: "Aizawl", lat: 23.7271, lng: 92.7176 },
  { name: "Agartala", lat: 23.8315, lng: 91.2868 },
  { name: "Itanagar", lat: 27.0844, lng: 93.6053 },
  { name: "Gangtok", lat: 27.3389, lng: 88.6065 },
  { name: "Dibrugarh", lat: 27.4728, lng: 94.912 },
  { name: "Tezpur", lat: 26.6528, lng: 92.7926 },
];
const CHUNK = 24; // Matrix takes 25 coordinates: the hub plus 24 places.

const env = Object.fromEntries(
  readFileSync(new URL("../.env", import.meta.url), "utf8")
    .split("\n")
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const get = (k) => process.env[k] ?? env[k] ?? (() => { throw new Error(`${k} is not set`); })();
const SUPABASE = get("VITE_SUPABASE_URL");
const KEY = get("VITE_SUPABASE_PUBLISHABLE_KEY");
const TOKEN = get("VITE_MAPBOX_TOKEN");
const REFERER = process.env.MAPBOX_REFERER ?? "http://localhost:8080/";

const res = await fetch(`${SUPABASE}/rest/v1/destinations?select=slug,coordinates&order=slug`, { headers: { apikey: KEY } });
if (!res.ok) throw new Error(`destinations: ${res.status}`);
const places = (await res.json()).flatMap((p) => {
  const m = typeof p.coordinates === "string" && p.coordinates.match(/^\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)$/);
  return m ? [{ slug: p.slug, lng: Number(m[1]), lat: Number(m[2]) }] : [];
});

const hubs = {};
for (const hub of HUBS) {
  const times = {};
  for (let i = 0; i < places.length; i += CHUNK) {
    const chunk = places.slice(i, i + CHUNK);
    const coords = [hub, ...chunk].map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
    const url = `https://api.mapbox.com/directions-matrix/v1/mapbox/driving/${coords}?sources=0&annotations=duration,distance&access_token=${TOKEN}`;
    const r = await fetch(url, { headers: { Referer: REFERER } });
    const json = await r.json();
    if (json.code !== "Ok") throw new Error(`Matrix ${hub.name}: ${json.code ?? r.status} ${json.message ?? ""}`);
    chunk.forEach((p, j) => {
      const sec = json.durations[0][j + 1];
      const m = json.distances[0][j + 1];
      // Null when Mapbox finds no road (an island with no bridge), 0 when it snaps both ends to one
      // spot (Shillong Peak from Shillong): the app estimates instead.
      if (sec && m) times[p.slug] = [Math.round(m / 1000), Math.round(sec / 60)];
    });
  }
  hubs[hub.name] = times;
  console.log(`${hub.name}: ${Object.keys(times).length}/${places.length} places`);
}

const out = new URL("../src/data/hubRoadTimes.json", import.meta.url);
writeFileSync(out, `${JSON.stringify({ hubs }, null, 0).replace(/("[A-Z][a-z]+":)/g, "\n$1")}\n`);
console.log(`Wrote ${fileURLToPath(out)}`);
