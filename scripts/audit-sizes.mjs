#!/usr/bin/env node
/**
 * Size audit (docs/sizing.md): opens the app's screens at phone, tablet and
 * desktop widths and measures what the sizing rules care about.
 *
 *   node scripts/audit-sizes.mjs [--base http://localhost:8080] [--out dir]
 *        [--widths 320,384,1280] [--routes /stays,/explore] [--playwright path/to/playwright-core]
 *        [--examples 6]   (how many small targets to list per screen)
 *
 * Needs the dev server running and Playwright's Chromium installed. For each
 * route × width it records: sideways scroll, tappable things under 40 px, text
 * under 11 px, px of controls before the first card, cards taller than half
 * the screen, page errors; and saves a screenshot. Writes report.json and
 * report.md into --out. Signed-in screens use a mocked session (no real login):
 * other API calls go out with the public key, so they show empty states.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};

const BASE = arg("base", "http://localhost:8080");
const OUT = arg("out", "audit-out");
const WIDTHS = arg("widths", "320,360,384,412,430,600,768,1024,1280,1440").split(",").map(Number);
const PW = arg("playwright", "playwright-core");
const EXAMPLES = Number(arg("examples", "6"));

/** Public screens, and screens that need a signed-in person. */
const PUBLIC = [
  "/", "/explore", "/explore/state/arunachal-pradesh", "/stays", "/stays?view=map", "/stays?show=rentals",
  "/stays/cedar-homestay-2e8cb29b-e893-5d01-9001-7a63a3aeef81", "/plan", "/road", "/community",
  "/community?tab=clubs", "/community?tab=stories", "/community/post/b40b7792-0cc8-4b3d-bfbb-4774314a66c3",
  "/guides", "/festivals", "/cultures", "/permits", "/northeast", "/about", "/auth", "/privacy", "/offline",
  "/auth?mode=signup", "/reset-password", "/welcome", "/road/ride",
];
const SIGNED_IN = [
  "/#signed-in", "/me", "/me?tab=saved", "/me?tab=settings", "/saved?tab=stays", "/notifications", "/messages", "/host",
  // Forms (P5.9 step 6)
  "/explore/add", "/road/help/add", "/stories/write",
];
const ROUTES = arg("routes", null)?.split(",") ?? [...PUBLIC, ...SIGNED_IN];

const HEIGHT = (w) => (w < 600 ? 800 : w < 1024 ? 1024 : 900);
const slug = (r) => r.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home";

/** Runs inside the page: the numbers for one screen. */
function measure(EXAMPLES) {
  const W = innerWidth;
  const H = innerHeight;
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && r.bottom > 0 && r.top < H * 3;
  };
  const label = (el) =>
    (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);

  // Tappable things: links inside running text are exempt (they're sized by the text).
  const tappables = [...document.querySelectorAll("a[href], button, [role=button], [role=tab], input:not([type=hidden]), select, textarea")]
    .filter(visible)
    .filter((el) => !(el.tagName === "A" && getComputedStyle(el).display === "inline" && el.closest("p, li")))
    // Mapbox's attribution and logo are its required credit, not controls we size.
    .filter((el) => !el.matches(".mapboxgl-ctrl-attrib-button, .mapboxgl-ctrl-logo, .mapboxgl-ctrl-attrib a"))
    // Hidden form mirrors (Radix renders a native select / input for forms); people tap the visible control.
    .filter((el) => !el.closest("[aria-hidden=true]"));
  // A link stretched over its card (::after inset 0) is as big as the card.
  const hitRect = (el) => {
    const after = getComputedStyle(el, "::after");
    const card = after.position === "absolute" && el.closest("article");
    const r = (card || el).getBoundingClientRect();
    // Switches and checkboxes draw small but carry an invisible tap area (::before with negative insets).
    const before = getComputedStyle(el, "::before");
    if (before.position === "absolute" && before.content !== "none") {
      const out = (v) => Math.max(0, -parseFloat(v) || 0);
      return { width: r.width + out(before.left) + out(before.right), height: r.height + out(before.top) + out(before.bottom) };
    }
    return r;
  };
  const small = tappables
    .map((el) => ({ el, r: hitRect(el) }))
    .filter(({ r }) => r.height < 40 || r.width < 40)
    .map(({ el, r }) => `${label(el)} (${Math.round(r.width)}×${Math.round(r.height)})`);

  const tinyText = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el)) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 11 && !el.closest(".mapboxgl-map, .sr-only")) tinyText.push(`${label(el)} (${size}px)`);
  }

  // Text inputs under 16 px make iPhones zoom in on focus (docs/sizing.md).
  const smallInputs = W < 640
    ? [...document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), textarea, select")]
        .filter(visible)
        .filter((el) => !el.closest("[aria-hidden=true]") && parseFloat(getComputedStyle(el).fontSize) < 16)
        .map((el) => `${label(el)} (${getComputedStyle(el).fontSize})`)
    : [];

  const header = document.querySelector("header");
  const headerBottom = header ? header.getBoundingClientRect().bottom + scrollY : 0;
  const firstCard = [...document.querySelectorAll("main article, article, [data-card]")].find(visible);
  const beforeContent = firstCard ? Math.round(firstCard.getBoundingClientRect().top + scrollY - headerBottom) : null;
  const cards = [...document.querySelectorAll("article")].filter(visible).map((a) => a.getBoundingClientRect());
  const tallCards = cards.filter((r) => r.height > H * 0.5).length;
  const biggestCard = cards.length ? cards.reduce((m, r) => (r.height > m.height ? r : m)) : null;

  return {
    sideways: document.documentElement.scrollWidth > W + 1,
    smallTargets: small.length,
    smallExamples: [...new Set(small)].slice(0, EXAMPLES),
    tinyText: tinyText.length,
    tinyExamples: [...new Set(tinyText)].slice(0, 4),
    smallInputs: smallInputs.length,
    smallInputExamples: smallInputs.slice(0, 4),
    beforeContent,
    cards: cards.length,
    biggestCard: biggestCard ? `${Math.round(biggestCard.width)}×${Math.round(biggestCard.height)}` : null,
    tallCards,
  };
}

async function main() {
  const { chromium } = await import(PW.startsWith("/") ? pathToFileURL(PW).href : PW);
  mkdirSync(OUT, { recursive: true });
  const env = readFileSync(".env", "utf8");
  const anon = env.match(/^VITE_SUPABASE_(?:PUBLISHABLE|ANON)_KEY="?([^"\n]+)/m)?.[1];
  const ref = env.match(/^VITE_SUPABASE_URL="?https:\/\/([a-z0-9]+)\./m)?.[1];

  const browser = await chromium.launch();
  const rows = [];

  for (const signedIn of [false, true]) {
    const routes = ROUTES.filter((r) => SIGNED_IN.includes(r) === signedIn);
    if (!routes.length) continue;
    for (const w of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT(w) }, isMobile: w < 600, hasTouch: w <= 1024 });
      if (signedIn && anon && ref) {
        const uid = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
        const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
        const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: uid, role: "authenticated", exp: 4102444800 })}.sig`;
        const user = { id: uid, aud: "authenticated", role: "authenticated", email: "rider@example.com", app_metadata: {}, user_metadata: { full_name: "Test Rider" }, created_at: "2026-01-01T00:00:00Z" };
        await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [`sb-${ref}-auth-token`, JSON.stringify({ access_token: jwt, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: 4102444800, user })]);
        await ctx.route("**/rest/v1/**", (r) => r.continue({ headers: { ...r.request().headers(), authorization: `Bearer ${anon}` } }));
        await ctx.route("**/auth/v1/user**", (r) => r.fulfill({ json: user }));
      }
      for (const route of routes) {
        const page = await ctx.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
        try {
          await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 30000 });
        } catch {
          /* slow map tiles: measure what's there */
        }
        await page.waitForTimeout(1200);
        const m = await page.evaluate(measure, EXAMPLES).catch((e) => ({ error: String(e) }));
        const shot = join(OUT, String(w), `${slug(route)}.png`);
        mkdirSync(join(OUT, String(w)), { recursive: true });
        await page.screenshot({ path: shot }).catch(() => {});
        rows.push({ route, width: w, signedIn, errors, ...m, shot });
        await page.close();
        process.stdout.write(".");
      }
      await ctx.close();
    }
  }
  await browser.close();

  writeFileSync(join(OUT, "report.json"), JSON.stringify(rows, null, 2));
  const md = [
    "| route | width | sideways | small targets | tiny text | inputs < 16 px | px before first card | biggest card | cards > ½ screen | errors |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...rows.map((r) =>
      `| ${r.route} | ${r.width} | ${r.sideways ? "YES" : ""} | ${r.smallTargets || ""} | ${r.tinyText || ""} | ${r.smallInputs || ""} | ${r.beforeContent ?? ""} | ${r.biggestCard ?? ""} | ${r.tallCards || ""} | ${r.errors?.length || ""} |`,
    ),
  ].join("\n");
  writeFileSync(join(OUT, "report.md"), md + "\n");
  console.log(`\n${rows.length} screens → ${join(OUT, "report.md")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
