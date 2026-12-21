#!/usr/bin/env node
/**
 * RR3b: builds src/data/tollFees.json, the plaza fee list the trip cost uses to
 * price the toll booths Mapbox puts on a route.
 *
 * Source: NHAI's Toll Information System (tis.nhai.gov.in, map endpoint
 * GetTollPlazaInfoForMapOnPC), 2020 snapshot shared by datameet
 * (gist planemad/fa8eb76f09ec2f95997a2b819381ea4e), kept here as
 * nhai-tis-2020.csv. TIS didn't answer from any network we tried in Dec 2026;
 * when it does, save a fresh export as CSV with the same columns, re-run this,
 * and lower TOLL_REVISION_FACTOR in src/lib/route-intel/tolls.ts to match.
 *
 * Fees stay as published (2020 rupees); the app scales them for the yearly
 * 1 April revisions. Bus: the CSV has only the return fee ("Busrate Multi"),
 * and NHAI's return fee is 1.5x the single, so single = return / 1.5.
 *
 *   node scripts/tolls/build-fees.mjs            # writes the JSON
 *   node scripts/tolls/build-fees.mjs --check    # checks only
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, "nhai-tis-2020.csv");
const OUT = join(here, "../../src/data/tollFees.json");

/** Splits one CSV line, honouring quotes. */
export function splitCsv(line) {
  const out = [];
  let cur = "";
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const round5 = (n) => Math.round(n / 5) * 5;
const inIndia = (lat, lng) => lat > 6 && lat < 37.5 && lng > 68 && lng < 97.5;

/** Rows -> [name, lat, lng, car, lcv, bus] plus the problems found. */
export function buildFees(csv) {
  const [head, ...lines] = csv.trim().split(/\r?\n/);
  const cols = splitCsv(head);
  const at = (name) => {
    const i = cols.indexOf(name);
    if (i < 0) throw new Error(`Missing column ${name}`);
    return i;
  };
  const c = {
    name: at("Tollname"),
    lat: at("Latitude"),
    lng: at("Longitude"),
    car: at("Car Rate Single"),
    lcv: at("Lcvrate Single"),
    bus: at("Busrate Multi"),
  };
  const rows = [];
  const problems = [];
  for (const line of lines) {
    const f = splitCsv(line);
    const name = f[c.name].replace(/\s+/g, " ");
    let lat = Number(f[c.lat]);
    let lng = Number(f[c.lng]);
    // A few rows have latitude and longitude the wrong way round.
    if (!inIndia(lat, lng) && inIndia(lng, lat)) [lat, lng] = [lng, lat];
    const car = Number(f[c.car]);
    const lcv = Number(f[c.lcv]);
    const bus = round5(Number(f[c.bus]) / 1.5);
    if (!inIndia(lat, lng)) {
      problems.push(`${name}: outside India (${lat}, ${lng})`);
      continue;
    }
    if (!(car > 0) || !(lcv > 0) || !(bus > 0)) {
      problems.push(`${name}: missing fee (car ${car}, lcv ${lcv}, bus ${bus})`);
      continue;
    }
    if (!(car <= lcv && lcv <= bus)) problems.push(`${name}: fees out of order (car ${car}, lcv ${lcv}, bus ${bus}), kept`);
    rows.push([name, Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5, car, lcv, bus]);
  }
  return { rows, problems };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { rows, problems } = buildFees(readFileSync(SRC, "utf8"));
  for (const p of problems) console.warn("•", p);
  console.log(`${rows.length} plazas kept, ${problems.length} notes`);
  if (!process.argv.includes("--check")) {
    const body = { source: "NHAI Toll Information System, 2020 snapshot (datameet)", feesYear: 2020, plazas: rows };
    writeFileSync(OUT, JSON.stringify(body) + "\n");
    console.log(`wrote ${OUT}`);
  }
}
