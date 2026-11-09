// Generates TripWeave logo concept SVGs into docs/brand/concepts/.
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const C = { espresso: "#14120F", paper: "#FAF7F2", amber: "#D97706", amberLight: "#F59E0B", forest: "#24573B" };

// Each concept: strands drawn in order; `gapFor` cuts a gap (over-under) into a strand where another passes over.
// A strand = { d, color? }  gaps = [{ strand: index cut, d: path of the strand passing over }]
const W = 6.5; // stroke width on a 48 grid
const CONCEPTS = {
  "woven-road": {
    name: "Woven road",
    idea: "Two road ribbons cross over and under like a weave, and read as a T. The stem bends away like a road.",
    strands: [
      { d: "M9 15 H39", role: "a" },
      { d: "M24 8 V29 Q24 39 34 39 H39", role: "b" },
    ],
    // vertical passes over the horizontal bar
    gaps: [{ cut: 0, over: "M24 11 V19" }],
  },
  "loom-diamond": {
    name: "Loom diamond",
    idea: "The diamond with a heart from Northeast handloom borders (gamosa, mekhela): woven cloth and a place you're going to.",
    strands: [
      { d: "M24 8.5 L39.5 24 L24 39.5 L8.5 24 Z", role: "a", width: 6 },
      { d: "M24 19.5 L28.5 24 L24 28.5 L19.5 24 Z", role: "b", width: 5, fill: true },
    ],
    gaps: [],
  },
  "pin-thread": {
    name: "Pin and thread",
    idea: "A map pin drawn as one thread that ties a loop at the place and runs on as the road.",
    strands: [
      { d: "M24 37 C17 29 11 23.5 11 17.5 A13 13 0 0 1 37 17.5 C37 23.5 31 29 24 37", role: "a" },
      { d: "M24 37 Q27 42 34 42 H41", role: "b" },
      { d: "M24 12.5 A5 5 0 1 1 23.99 12.5", role: "b", width: 5 },
    ],
    gaps: [],
  },
};

function symbol(id, c, { a, b, gapStroke = W + 3 }) {
  const masks = c.gaps
    .map(
      (g, i) =>
        `<mask id="${id}-m${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><rect width="48" height="48" fill="#fff"/><path d="${g.over}" stroke="#000" stroke-width="${gapStroke}" stroke-linecap="butt" fill="none"/></mask>`,
    )
    .join("");
  const strands = c.strands
    .map((s, i) => {
      const gi = c.gaps.findIndex((g) => g.cut === i);
      const mask = gi >= 0 ? ` mask="url(#${id}-m${gi})"` : "";
      return `<path d="${s.d}" stroke="${s.role === "a" ? a : b}" stroke-width="${s.width ?? W}" stroke-linecap="round" stroke-linejoin="round" fill="${s.fill ? (s.role === "a" ? a : b) : "none"}"${mask}/>`;
    })
    .join("");
  return `<defs>${masks}</defs>${strands}`;
}

const svg = (inner, { bg, size = 48 } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="${size}" height="${size}">${bg ? `<rect width="48" height="48" rx="11" fill="${bg}"/>` : ""}${inner}</svg>\n`;

const variants = {
  colour: { bg: C.espresso, a: C.paper, b: C.amberLight },
  "colour-paper": { bg: C.paper, a: C.espresso, b: C.amber },
  "mono-dark": { a: C.espresso, b: C.espresso },
  "mono-light": { a: C.paper, b: C.paper },
};
const manifest = [];
for (const [key, c] of Object.entries(CONCEPTS)) {
  for (const [v, opt] of Object.entries(variants)) {
    const file = `${key}-${v}.svg`;
    writeFileSync(`${OUT}/${file}`, svg(symbol(`${key}-${v}`, c, opt), { bg: opt.bg }));
  }
  manifest.push({ key, name: c.name, idea: c.idea });
}
writeFileSync(`${OUT}/concepts.json`, JSON.stringify(manifest, null, 2) + "\n");
console.log("wrote", manifest.length * 4, "svgs");

// ── Preview page (Artifact): node build.mjs <svgDir> <page.html> ──
const PAGE = process.argv[3];
if (PAGE) {
  const themed = (key, c, size, label) =>
    `<svg viewBox="0 0 48 48" width="${size}" height="${size}" role="img" aria-label="${label}">${symbol(`${key}-t${size}`, c, { a: "var(--sym-a)", b: "var(--sym-b)" }).replace(/(stroke|fill)="(var\(--sym-[ab]\))"/g, 'style="$1:$2"')}</svg>`;
  const tile = (key, c, size, v = "colour") => {
    const opt = variants[v];
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" role="img" aria-label="${c.name} app icon, ${size} pixels"><rect width="48" height="48" rx="11" fill="${opt.bg}"/>${symbol(`${key}-${v}-${size}`, c, opt)}</svg>`;
  };
  const sections = Object.entries(CONCEPTS)
    .map(([key, c], i) => {
      const sizes = [16, 24, 32, 48, 96, 160];
      return `
<section class="concept" id="${key}" aria-labelledby="${key}-h">
  <header class="concept-head">
    <p class="eyebrow">Direction ${String.fromCharCode(65 + i)}</p>
    <h2 id="${key}-h">${c.name}</h2>
    <p class="idea">${c.idea}</p>
  </header>

  <div class="block">
    <h3>App icon at real sizes</h3>
    <div class="row sizes">${sizes.map((n) => `<figure>${tile(key, c, n)}<figcaption>${n}px</figcaption></figure>`).join("")}</div>
    <div class="row sizes alt">${sizes.slice(0, 4).map((n) => `<figure>${tile(key, c, n, "colour-paper")}<figcaption>${n}px</figcaption></figure>`).join("")}<p class="note">Paper version, for light surfaces</p></div>
  </div>

  <div class="block grid2">
    <div>
      <h3>One colour</h3>
      <div class="mono-pair">
        <div class="swatch paper">${[16, 32, 64].map((n) => `<img alt="" width="${n}" height="${n}" src="data:image/svg+xml;utf8,${encodeURIComponent(svg(symbol(`${key}-md${n}`, c, variants["mono-dark"])))}">`).join("")}</div>
        <div class="swatch ink">${[16, 32, 64].map((n) => `<img alt="" width="${n}" height="${n}" src="data:image/svg+xml;utf8,${encodeURIComponent(svg(symbol(`${key}-ml${n}`, c, variants["mono-light"])))}">`).join("")}</div>
      </div>
      <p class="note">For stamps, receipts, embroidery, a sticker on a helmet.</p>
    </div>
    <div>
      <h3>With the name</h3>
      <div class="lockup">${themed(key, c, 44, `${c.name} symbol`)}<span class="wordmark">TripWeave</span></div>
      <p class="note">Website header, social cards, documents. Follows light and dark.</p>
    </div>
  </div>

  <div class="block">
    <h3>Where people will see it</h3>
    <div class="row context">
      <div class="browser" aria-label="Browser tab">
        <div class="tab">${tile(key, c, 16)}<span>TripWeave · Plan your Northeast ride</span></div>
        <div class="bar"></div>
      </div>
      <div class="phone" aria-label="Phone home screen">
        <div class="apps">
          <span class="ghost"></span><span class="ghost"></span>
          <figure>${tile(key, c, 56)}<figcaption>TripWeave</figcaption></figure>
          <span class="ghost"></span>
        </div>
      </div>
    </div>
  </div>
</section>`;
    })
    .join("\n");

  const page = `<title>TripWeave Logo Concepts</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Inter:wght@400;500;600&display=swap">
<style>
/* Layout: a single reading column of three concept sheets, each a sequence of proofs from tiny to in-context. */
:root {
  --bg: #FAF7F2; --card: #FFFFFF; --fg: #14120F; --muted: #6B6358; --line: #E7E0D5;
  --accent: #9B4808; --sym-a: #14120F; --sym-b: #D97706; --screen: #EDE6DA;
  --display: "DM Serif Display", Georgia, "Times New Roman", serif;
  --body: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {
  --bg: #14120F; --card: #1E1B17; --fg: #F3EEE6; --muted: #A99F91; --line: #2F2A24;
  --accent: #F59E0B; --sym-a: #F3EEE6; --sym-b: #F59E0B; --screen: #26221D; color-scheme: dark } }
:root[data-theme="dark"] {
  --bg: #14120F; --card: #1E1B17; --fg: #F3EEE6; --muted: #A99F91; --line: #2F2A24;
  --accent: #F59E0B; --sym-a: #F3EEE6; --sym-b: #F59E0B; --screen: #26221D; color-scheme: dark }
body { background: var(--bg); color: var(--fg); font: 15px/1.6 var(--body);
  padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
main { max-width: 880px; margin: 0 auto; padding-block: 48px 72px; display: grid; gap: 56px; }
h1, h2 { font-family: var(--display); font-weight: 400; line-height: 1.1; text-wrap: balance; margin: 0; }
h1 { font-size: clamp(2.2rem, 6vw, 3.4rem); }
h2 { font-size: clamp(1.8rem, 4.5vw, 2.4rem); }
h3 { font-size: 0.75rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); font-weight: 600; margin: 0 0 12px; }
p { margin: 0; max-width: 65ch; }
.eyebrow { font-size: 0.75rem; letter-spacing: 0.16em; text-transform: uppercase; color: var(--accent); font-weight: 600; }
.intro { display: grid; gap: 14px; }
.intro .lede { font-size: 1.05rem; color: var(--muted); }
.jump { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.jump a { color: var(--fg); text-decoration: none; border: 1px solid var(--line); border-radius: 999px; padding: 6px 14px; font-size: 0.9rem; }
.jump a:hover, .jump a:focus-visible { border-color: var(--accent); outline: none; }
.concept { display: grid; gap: 28px; padding-top: 40px; border-top: 1px solid var(--line); }
.concept-head { display: grid; gap: 8px; }
.idea { color: var(--muted); }
.block { display: grid; gap: 4px; }
.row { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 20px; }
.sizes figure { margin: 0; display: grid; justify-items: center; gap: 6px; }
.sizes figcaption, .note { font-size: 0.78rem; color: var(--muted); font-variant-numeric: tabular-nums; }
.sizes.alt { margin-top: 18px; align-items: center; }
.grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 28px; }
.grid2 > div { min-width: 0; display: grid; gap: 10px; align-content: start; }
.mono-pair { display: flex; flex-wrap: wrap; gap: 10px; }
.swatch { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 12px; }
.swatch.paper { background: #FAF7F2; border: 1px solid #E7E0D5; }
.swatch.ink { background: #14120F; }
.lockup { display: flex; align-items: center; gap: 12px; padding: 18px 20px; background: var(--card); border: 1px solid var(--line); border-radius: 12px; width: fit-content; max-width: 100%; }
.wordmark { font-family: var(--display); font-size: 2rem; line-height: 1; color: var(--fg); }
.context { align-items: stretch; }
.browser { flex: 1 1 300px; min-width: 0; background: var(--screen); border-radius: 12px; padding: 10px 10px 0; display: grid; gap: 0; }
.tab { display: flex; align-items: center; gap: 8px; background: var(--card); border-radius: 9px 9px 0 0; padding: 9px 12px; font-size: 0.82rem; max-width: 280px; min-width: 0; }
.tab span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bar { height: 46px; background: var(--card); border-radius: 0 0 0 0; }
.phone { flex: 0 1 240px; background: linear-gradient(160deg, #24573B, #1D6A85); border-radius: 20px; padding: 22px 18px; }
.apps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; justify-items: center; align-items: start; }
.apps figure { margin: 0; display: grid; justify-items: center; gap: 4px; }
.apps figcaption { font-size: 0.66rem; color: #FAF7F2; }
.ghost { width: 40px; height: 40px; border-radius: 10px; background: rgba(250,247,242,0.22); }
.next { display: grid; gap: 12px; padding: 24px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); }
.next ol { margin: 0; padding-left: 1.2em; display: grid; gap: 6px; max-width: 65ch; }
@media (max-width: 480px) { .wordmark { font-size: 1.6rem; } .phone { flex-basis: 100%; } }
</style>
<main>
  <header class="intro">
    <p class="eyebrow">TripWeave · logo directions</p>
    <h1>Three ways to draw TripWeave</h1>
    <p class="lede">Rough concepts to pick a direction, not finished logos. Each one is checked where it has to work: a 16-pixel browser tab, an Android home screen, one colour on a sticker, and next to the name. A designer polishes the one you choose.</p>
    <nav class="jump" aria-label="Concepts">${Object.entries(CONCEPTS).map(([k, c], i) => `<a href="#${k}">${String.fromCharCode(65 + i)} · ${c.name}</a>`).join("")}</nav>
  </header>
${sections}
  <section class="next" aria-labelledby="next-h">
    <h2 id="next-h" style="font-size:1.6rem">Choosing</h2>
    <ol>
      <li>Look at the 16px and one-colour versions first. A logo that only works big won't work as an app icon.</li>
      <li>Pick one, or mix (for example the pin's shape with the diamond inside it).</li>
      <li>Before paying a designer, check that "TripWeave" is free to trademark in India and that the domains are available.</li>
      <li>The designer gets a one-page brief and returns the full icon set: favicon, web app icons, Android adaptive icon, social image.</li>
    </ol>
  </section>
</main>
`;
  writeFileSync(PAGE, page);
  console.log("wrote page", PAGE);
}
