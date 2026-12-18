/**
 * Sample cafes for localhost only (R1.45g). Lets the owner click through every
 * cafe screen before the real cafes are loaded, without writing anything to
 * the database.
 *
 * Loaded from main.tsx only under `import.meta.env.DEV`, so it never ships in
 * the website build or the Android app. Turn on with `?sample-cafes=1`, off
 * with `?sample-cafes=0`. While on, Supabase REST reads for places and cafe
 * details get these rows added, and a badge says so on every page.
 */

export const SAMPLE_FLAG_KEY = "tripweave-dev-sample-cafes";
const DAY_MS = 86_400_000;

interface SampleSeed {
  n: number;
  name: string;
  location: string;
  state: string;
  lng: number;
  lat: number;
  photo: string;
  opens: string;
  closes: string;
  closedDay: string | null;
  parking: "none" | "few" | "plenty" | null;
  roadNote: string | null;
  daysAgo: number;
  about: string;
}

const SEEDS: SampleSeed[] = [
  { n: 1, name: "Pine Window Cafe", location: "Near Sohra, East Khasi Hills", state: "Meghalaya", lng: 91.7302, lat: 25.2843, photo: "cherrapunji", opens: "07:00", closes: "18:00", closedDay: "tue", parking: "plenty", roadNote: "Last 3 km narrow, broken after rain", daysAgo: 21, about: "Big windows over the valley, hot momos and strong coffee." },
  { n: 2, name: "Lakeside Brew", location: "Umiam, Ri-Bhoi", state: "Meghalaya", lng: 91.8846, lat: 25.6714, photo: "shillong", opens: "08:00", closes: "20:00", closedDay: null, parking: "few", roadNote: null, daysAgo: 5, about: "Right off the highway above the lake." },
  { n: 3, name: "Living Root Coffee", location: "Mawlynnong, East Khasi Hills", state: "Meghalaya", lng: 91.9387, lat: 25.2016, photo: "mawlynnong", opens: "09:00", closes: "17:00", closedDay: "mon", parking: "few", roadNote: null, daysAgo: 12, about: "A village cafe near the root bridge." },
  { n: 4, name: "Brahmaputra Steps", location: "Uzan Bazar, Guwahati", state: "Assam", lng: 91.7539, lat: 26.1906, photo: "majuli", opens: "07:30", closes: "22:00", closedDay: null, parking: "plenty", roadNote: null, daysAgo: 2, about: "Riverside breakfast before the ride out of Guwahati." },
  { n: 5, name: "Kameng Riverside Cafe", location: "Bhalukpong, West Kameng", state: "Arunachal Pradesh", lng: 92.6415, lat: 27.0045, photo: "bomdila", opens: "06:30", closes: "19:00", closedDay: null, parking: "plenty", roadNote: "On the highway, easy in and out", daysAgo: 9, about: "The last good coffee before the climb to Bomdila." },
  { n: 6, name: "Dirang Valley Brews", location: "Dirang, West Kameng", state: "Arunachal Pradesh", lng: 92.2357, lat: 27.3614, photo: "dirang", opens: "08:00", closes: "18:00", closedDay: "sun", parking: "few", roadNote: null, daysAgo: 30, about: "Apple cake and a warm stove." },
  { n: 7, name: "Hornbill Hill Cafe", location: "Kohima", state: "Nagaland", lng: 94.1086, lat: 25.6701, photo: "kohima", opens: "09:00", closes: "19:00", closedDay: "sun", parking: "plenty", roadNote: null, daysAgo: 14, about: "Naga coffee with a view over Kohima." },
  { n: 8, name: "Tea Garden Halt", location: "Near Tezpur, Sonitpur", state: "Assam", lng: 92.7926, lat: 26.6528, photo: "kaziranga", opens: "07:00", closes: "18:30", closedDay: null, parking: "plenty", roadNote: null, daysAgo: 40, about: "Fresh Assam tea between tea gardens." },
  { n: 9, name: "Ziro Pine Cafe", location: "Hapoli, Lower Subansiri", state: "Arunachal Pradesh", lng: 93.8318, lat: 27.5449, photo: "ziro", opens: "08:00", closes: "17:30", closedDay: "mon", parking: null, roadNote: "Road in is rough after Kimin", daysAgo: 25, about: "Small pine-wood cafe in the valley." },
];

const idFor = (n: number) => `00000000-0000-4000-8000-0000cafe${String(n).padStart(4, "0")}`;
const slugFor = (s: SampleSeed) => `sample-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

export function samplePlaces(now = Date.now()) {
  return SEEDS.map((s) => ({
    id: idFor(s.n),
    slug: slugFor(s),
    name: `Sample: ${s.name}`,
    location: s.location,
    state: s.state,
    category: "cafe",
    description: `${s.about} (Sample cafe for localhost previews. Not a real listing.)`,
    best_time: "Year-round",
    biker_friendly: true,
    is_featured: false,
    images: [`/images/places/${s.photo}.webp`],
    image_credits: [],
    coordinates: `(${s.lng},${s.lat})`,
    verification: "verified",
    added_by: null,
    confirmations: 0,
    created_at: new Date(now - 60 * DAY_MS).toISOString(),
    updated_at: new Date(now - s.daysAgo * DAY_MS).toISOString(),
    discovery_status: "popular",
    duration: null,
    entry_fee: null,
    highlights: null,
    rating: null,
    review_count: 0,
    verified_at: null,
  }));
}

export function sampleDetails(now = Date.now()) {
  return SEEDS.map((s) => ({
    destination_id: idFor(s.n),
    opens_at: `${s.opens}:00`,
    closes_at: `${s.closes}:00`,
    closed_day: s.closedDay,
    bike_parking: s.parking,
    road_note: s.roadNote,
    status: "open",
    confirmed_by: "rider",
    last_confirmed_at: new Date(now - s.daysAgo * DAY_MS).toISOString(),
    updated_at: new Date(now - s.daysAgo * DAY_MS).toISOString(),
  }));
}

/* ─── Request matching (pure, unit tested) ─── */

export type SampleAnswer =
  /** Answer without the network. */
  | { kind: "reply"; status: number; body: unknown }
  /** Ask the network, then add these rows to its list. */
  | { kind: "append"; rows: unknown[] }
  /** Not ours: pass straight through. */
  | null;

const eq = (v: string | null) => (v?.startsWith("eq.") ? v.slice(3) : null);
const inList = (v: string | null) => (v?.startsWith("in.(") ? v.slice(4, -1).split(",").map((x) => x.replace(/"/g, "")) : null);

/** What to do with one Supabase REST request while sample cafes are on. */
export function answerSample(method: string, url: URL, accept: string, body?: unknown, now = Date.now()): SampleAnswer {
  const table = url.pathname.match(/\/rest\/v1\/([^/]+)$/)?.[1];
  if (!table) return null;
  const q = url.searchParams;
  const wantsObject = accept.includes("vnd.pgrst.object");
  const one = (rows: unknown[]): SampleAnswer =>
    wantsObject ? (rows[0] ? { kind: "reply", status: 200, body: rows[0] } : null) : { kind: "reply", status: 200, body: rows };

  if (table === "destinations" && method === "GET") {
    const places = samplePlaces(now);
    const id = eq(q.get("id"));
    const slug = eq(q.get("slug"));
    if (id || slug) {
      const hit = places.filter((p) => p.id === id || p.slug === slug);
      return hit.length ? one(hit) : null;
    }
    const ids = inList(q.get("id"));
    if (ids) return { kind: "append", rows: places.filter((p) => ids.includes(p.id)) };
    const state = eq(q.get("state"));
    const category = eq(q.get("category"));
    const notId = q.get("id")?.startsWith("neq.") ? q.get("id")!.slice(4) : null;
    if (category && category !== "cafe") return null;
    return {
      kind: "append",
      rows: places.filter((p) => (!state || p.state === state) && p.id !== notId),
    };
  }

  if (table === "cafe_details" && method === "GET") {
    if (q.get("status")) return { kind: "reply", status: 200, body: [] };
    const details = sampleDetails(now);
    const one_ = eq(q.get("destination_id"));
    if (one_) {
      const hit = details.filter((d) => d.destination_id === one_);
      return hit.length ? one(hit) : null;
    }
    const ids = inList(q.get("destination_id"));
    if (ids) return { kind: "reply", status: 200, body: details.filter((d) => ids.includes(d.destination_id)) };
    return null;
  }

  if (table === "cafe_reports" && method === "POST") {
    const rows = Array.isArray(body) ? body : [body];
    const sampleIds = new Set(SEEDS.map((s) => idFor(s.n)));
    if (rows.some((r) => sampleIds.has((r as { destination_id?: string } | null)?.destination_id ?? ""))) {
      return { kind: "reply", status: 201, body: [] };
    }
  }
  return null;
}

/* ─── Switch, fetch wrapper and badge ─── */

function readSwitch(): boolean {
  try {
    const param = new URLSearchParams(window.location.search).get("sample-cafes");
    if (param === "1") localStorage.setItem(SAMPLE_FLAG_KEY, "1");
    if (param === "0") localStorage.removeItem(SAMPLE_FLAG_KEY);
    return localStorage.getItem(SAMPLE_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

function showBadge() {
  const badge = document.createElement("div");
  badge.setAttribute("role", "note");
  badge.style.cssText =
    "position:fixed;left:8px;bottom:calc(72px + env(safe-area-inset-bottom));z-index:2147483000;" +
    "background:#1c1917;color:#fafaf9;font:600 12px/1.2 system-ui,sans-serif;padding:6px 10px;border-radius:999px;" +
    "box-shadow:0 2px 8px rgba(0,0,0,.25);display:flex;gap:8px;align-items:center";
  badge.innerHTML = 'Sample cafes · localhost <a href="?sample-cafes=0" style="color:#fbbf24;text-decoration:underline">turn off</a>';
  document.body.appendChild(badge);
}

export function installSampleCafes(supabaseUrl: string | undefined) {
  if (!supabaseUrl || !readSwitch()) return;
  const rest = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/`;
  const realFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (!url.href.startsWith(rest)) return realFetch(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    let body: unknown;
    if (method === "POST" && typeof init?.body === "string") {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = undefined;
      }
    }
    const answer = answerSample(method, url, headers.get("accept") ?? "", body);
    if (!answer) return realFetch(input, init);

    const json = (status: number, data: unknown) =>
      new Response(status === 204 ? null : JSON.stringify(data), {
        status,
        headers: { "content-type": "application/json", "content-range": "*/*" },
      });

    if (answer.kind === "reply") {
      if (url.pathname.endsWith("/cafe_reports")) {
        console.warn("[sample cafes] Still open? answer not saved (sample cafe)");
      }
      return json(answer.status, answer.body);
    }
    const res = await realFetch(input, init);
    try {
      const real = res.ok ? await res.clone().json() : [];
      return json(200, [...(Array.isArray(real) ? real : []), ...answer.rows]);
    } catch {
      return res;
    }
  };

  if (document.body) showBadge();
  else window.addEventListener("DOMContentLoaded", showBadge, { once: true });
  console.warn("[sample cafes] on: 9 sample cafes added (localhost only). Turn off with ?sample-cafes=0");
}
