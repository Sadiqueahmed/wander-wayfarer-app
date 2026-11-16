/**
 * Rules for importing stays from the owner's Google Sheet ("Ridgeloom stay
 * list", Stays tab) into `stays` (P5.7). Pure functions, tested in
 * src/lib/__tests__/sheetStays.test.ts; scripts/import-sheet-stays.mjs uses them.
 */
import { createHash } from "node:crypto";

/** Same box as the stays table's latitude/longitude checks. */
export const NE_BOX = { latMin: 21, latMax: 30, lngMin: 88, lngMax: 98 };

const STATES = ["Assam", "Meghalaya", "Arunachal Pradesh", "Nagaland", "Manipur", "Mizoram", "Tripura", "Sikkim"];

/**
 * "27.5859, 91.8594" or a Google Maps link with the place's pin
 * (`!3d<lat>!4d<lng>`, `@lat,lng`, `?q=lat,lng`). Short maps.app.goo.gl links
 * must be resolved first. Returns null when there's no pin or it's outside the
 * Northeast, so a wrong pin never reaches the map.
 */
export function parsePin(text) {
  const s = String(text ?? "").trim();
  if (!s) return { pin: null, problem: null };
  const m =
    s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ||
    s.match(/[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/) ||
    s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) ||
    s.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return { pin: null, problem: /goo\.gl/.test(s) ? "short link: needs resolving" : "couldn't read the location" };
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  const inBox = lat >= NE_BOX.latMin && lat <= NE_BOX.latMax && lng >= NE_BOX.lngMin && lng <= NE_BOX.lngMax;
  if (!inBox) return { pin: null, problem: `outside the Northeast (${lat.toFixed(4)}, ${lng.toFixed(4)})` };
  return { pin: { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) }, problem: null };
}

/** Yes / No / Don't know (or blank) → true / false / null ("not reported"). */
export function yesNo(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (s === "yes" || s === "y") return true;
  if (s === "no" || s === "n") return false;
  return null;
}

export function signal(v) {
  const s = String(v ?? "").trim().toLowerCase();
  return ["good", "patchy", "none"].includes(s) ? s : "unknown";
}

export function listingType(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (s.startsWith("guest")) return "guesthouse";
  if (s.startsWith("camp")) return "camp";
  if (s.startsWith("home")) return "homestay";
  return null;
}

/** Digits and spaces only (the table's check); "+91 98…" kept as written. */
export function phone(v) {
  const s = String(v ?? "").replace(/[-()]/g, " ").replace(/\s+/g, " ").trim();
  return /^\+?[0-9 ]{7,16}$/.test(s) ? s : null;
}

/** A 10-digit Indian mobile as "+91 XXXXXXXXXX", or null (landlines can't WhatsApp). */
export function mobile(v) {
  const d = String(v ?? "").replace(/\D/g, "").replace(/^0+/, "").replace(/^91(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? `+91 ${d}` : null;
}

export function price(v) {
  const n = Number(String(v ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/** Same name → same id, so re-running the import updates rather than duplicates. */
export function stayId(name) {
  const h = createHash("sha1").update(`ridgeloom/sheet-stay/${String(name).trim().toLowerCase()}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const HEADER = {
  name: "Name *",
  type: "Type *",
  village: "Village or town *",
  state: "State *",
  location: "Google Maps location *",
  phone: "Phone *",
  whatsapp: "WhatsApp (if different)",
  ok: "Called and OK to list? *",
  source: "Source",
  host: "Host name",
  priceFrom: "Price per night from (₹)",
  priceTo: "Price per night to (₹)",
  bike: "Bike parking",
  hot: "Hot water",
  fire: "Fireplace / heating",
  signal: "Phone signal",
  notes: "Notes for riders",
};

/**
 * Sheet rows (first row = headers) → stays ready to insert, plus what was
 * skipped and why. `villageFix` maps a stay name to a short village name when
 * the sheet's village cell holds a whole address.
 */
export function rowsToStays(values, villageFix = {}) {
  const [head, ...rows] = values;
  const col = Object.fromEntries(Object.entries(HEADER).map(([k, h]) => [k, head.indexOf(h)]));
  const get = (r, k) => (col[k] >= 0 ? String(r[col[k]] ?? "").trim() : "");
  const stays = [];
  const skipped = [];
  const notes = [];

  for (const r of rows) {
    const name = get(r, "name");
    if (!name || /^example/i.test(name)) continue;
    const type = listingType(get(r, "type"));
    const state = STATES.find((s) => s.toLowerCase() === get(r, "state").toLowerCase());
    const tel = phone(get(r, "phone"));
    const ok = yesNo(get(r, "ok")) === true;
    if (/hotel|resort/i.test(get(r, "type")) || /^hotel\b/i.test(name)) {
      skipped.push({ name, why: "hotel/resort: Ridgeloom lists homestays, guesthouses and camps only" });
      continue;
    }
    const missing = [!type && "type", !state && "state", !tel && "phone", !ok && "Called and OK = Yes"].filter(Boolean);
    if (missing.length) {
      skipped.push({ name, why: `needs ${missing.join(", ")}` });
      continue;
    }
    const villageCell = get(r, "village");
    const village = villageFix[name] ?? (villageCell.includes(",") ? null : villageCell);
    if (!village) {
      skipped.push({ name, why: "village cell is a full address: add the village name" });
      continue;
    }
    const { pin, problem } = parsePin(get(r, "location"));
    if (problem) notes.push({ name, note: `location ${problem}; listed without a pin` });
    const from = price(get(r, "priceFrom"));
    const to = price(get(r, "priceTo"));
    stays.push({
      id: stayId(name),
      name,
      listing_type: type,
      village,
      state,
      address: villageCell.includes(",") ? villageCell : null,
      latitude: pin?.lat ?? null,
      longitude: pin?.lng ?? null,
      host_phone: tel,
      host_whatsapp: mobile(get(r, "whatsapp")) ?? mobile(tel),
      host_name: get(r, "host") || null,
      price_min: from,
      price_max: to && from && to < from ? null : to,
      has_bike_parking: yesNo(get(r, "bike")),
      has_hot_water: yesNo(get(r, "hot")),
      has_fireplace: yesNo(get(r, "fire")),
      network_reliability: signal(get(r, "signal")),
      description: get(r, "notes") || null,
    });
  }
  return { stays, skipped, notes };
}
