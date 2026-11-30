// Ride Mode's nearby places (fuel, ATMs, help points, dhabas) from the public
// Overpass API, asked from the server instead of the rider's browser (R1.23).
//
// Why: on 2026-11-30 overpass-api.de answered 406 to requests without a proper
// User-Agent, which browsers can't set, and the browser's fallback mirror kept
// timing out. Here every request names Ridgeloom (as Overpass's usage policy
// asks), and more mirrors can be tried than the website's CSP allows.
//
// The caller sends only { kind, lat, lng }; the query is built here from the
// shared text in _shared/osmQuery.ts, so this can't be used as an open
// Overpass proxy. The point is snapped to the ~5 km grid and must be in India.
// Answers are kept in memory for a few hours, per running instance.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsFor, guarded } from "../_shared/guard.ts";
import { inIndiaBox, type OsmQueryKind, queryFor, snapCenter } from "../_shared/osmQuery.ts";

const SERVERS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const USER_AGENT = "Ridgeloom/1.0 (+https://ridgeloom.netlify.app; ridgeloom@zohomail.in)";
/** Per-server time limit; the query itself asks Overpass for 15 s. */
const SERVER_TIMEOUT_MS = 17_000;
/** Head start each server gets before the next one is asked too. */
const HEDGE_MS = 2_500;

const CACHE_TTL_MS = 6 * 3_600_000;
const CACHE_MAX = 300;
const cache = new Map<string, { at: number; body: string }>();

function cached(key: string): string | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.body;
}

function remember(key: string, body: string) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), body });
}

/** Staggered race: first good answer wins, the rest are cancelled. */
function race(query: string): Promise<string> {
  const body = new URLSearchParams({ data: query });
  const controllers: AbortController[] = [];
  const timers: number[] = [];
  return new Promise<string>((resolve, reject) => {
    let next = 0;
    let failed = 0;
    let done = false;
    let lastError = "Overpass unavailable";

    const finish = () => {
      done = true;
      timers.forEach(clearTimeout);
      controllers.forEach((c) => c.abort());
    };

    const launch = () => {
      if (done || next >= SERVERS.length) return;
      const url = SERVERS[next++];
      const ctrl = new AbortController();
      controllers.push(ctrl);
      timers.push(setTimeout(() => ctrl.abort(), SERVER_TIMEOUT_MS));
      timers.push(setTimeout(launch, HEDGE_MS));
      fetch(url, {
        method: "POST",
        body,
        signal: ctrl.signal,
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      })
        .then(async (res) => {
          if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}`);
          const text = await res.text();
          // Overpass can answer 200 with an HTML error page or a "remark" about a timeout.
          const json = JSON.parse(text);
          if (!Array.isArray(json?.elements)) throw new Error(`${new URL(url).host} bad answer`);
          if (json.remark && json.elements.length === 0) throw new Error(`${new URL(url).host} ${json.remark}`);
          return text;
        })
        .then(
          (text) => {
            if (done) return;
            finish();
            resolve(text);
          },
          (e) => {
            if (done) return;
            lastError = e instanceof Error ? e.message : String(e);
            failed++;
            if (failed >= SERVERS.length) {
              finish();
              reject(new Error(lastError));
            } else {
              launch(); // Failed fast: don't wait out the head start.
            }
          },
        );
    };
    launch();
  });
}

serve(guarded({ fn: "osm-overpass", auth: "optional", dailyLimit: 500, guestDailyLimit: 200, maxBodyBytes: 1_000 }, async (req) => {
  const json = (status: number, body: string) =>
    new Response(body, { status, headers: { ...corsFor(req), "Content-Type": "application/json" } });

  const input = await req.json().catch(() => ({}));
  const kind: OsmQueryKind | null = input?.kind === "food" ? "food" : input?.kind === "radar" ? "radar" : null;
  const lat = Number(input?.lat);
  const lng = Number(input?.lng);
  if (!kind || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return json(400, JSON.stringify({ error: 'Send { kind: "radar" | "food", lat, lng }.' }));
  }
  const center = snapCenter({ lat, lng });
  if (!inIndiaBox(center)) return json(400, JSON.stringify({ error: "Only places in India are looked up." }));

  const key = `${kind}:${center.lat},${center.lng}`;
  const hit = cached(key);
  if (hit) return json(200, hit);

  try {
    const text = await race(queryFor(kind, center));
    remember(key, text);
    return json(200, text);
  } catch (e) {
    console.error("osm-overpass: every server failed:", e instanceof Error ? e.message : e);
    return json(502, JSON.stringify({ error: "OpenStreetMap isn't answering right now." }));
  }
}));
