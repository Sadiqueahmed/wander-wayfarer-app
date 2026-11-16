// Draws every icon from the brand mark, a cream DM Serif Display "R" on deep
// amber: the Android launcher icons, splash screens, Play Store graphics, and the
// website's favicon and home-screen icons (public/). The same "R" is drawn in CSS
// in the header, footer and app bar. A placeholder until the real logo is chosen.
// Usage: PW=<path to the playwright package> node scripts/make-app-icons.cjs
// Re-run after changing the mark; it overwrites the files it makes.
const { chromium } = require(process.env.PW || "playwright");
const path = require("path");
const fs = require("fs");

const AMBER = "#9B4808";
const PAPER = "#FAF7F2";
const ROOT = path.resolve(__dirname, "..");
const RES = path.join(ROOT, "android/app/src/main/res");
const PLAY = path.join(ROOT, "docs/play");
const WEB = path.join(ROOT, "public");
const LETTER = "R";

const FONT = `<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Inter:wght@500&display=block" rel="stylesheet">`;
const page = (body, w, h) => `<!doctype html><html><head>${FONT}<style>
  html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:transparent}
  .t{font-family:'DM Serif Display',serif;color:${PAPER};line-height:1}
</style></head><body>${body}</body></html>`;

// The letter centred in a box. `glyph` is the font size as a share of the box.
const mark = (size, glyph, bg, radius) => `
  <div style="width:${size}px;height:${size}px;background:${bg};border-radius:${radius};
       display:flex;align-items:center;justify-content:center">
    <span class="t" style="font-size:${Math.round(size * glyph)}px;transform:translateY(-3%)">${LETTER}</span>
  </div>`;

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

(async () => {
  fs.mkdirSync(PLAY, { recursive: true });
  const browser = await chromium.launch();
  const shot = async (html, w, h, file, transparent = true) => {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.setContent(page(html, w, h), { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: file, omitBackground: transparent });
    await p.close();
  };

  for (const [d, k] of Object.entries(DENSITIES)) {
    const dir = path.join(RES, `mipmap-${d}`);
    // Adaptive icon foreground: 108dp, the mark kept inside the 66dp safe zone.
    const fg = Math.round(108 * k);
    await shot(mark(fg, 0.42, "transparent", "0"), fg, fg, path.join(dir, "ic_launcher_foreground.png"));
    // Legacy icons (Android 7): 48dp rounded square and circle.
    const lg = Math.round(48 * k);
    await shot(mark(lg, 0.6, AMBER, "22%"), lg, lg, path.join(dir, "ic_launcher.png"));
    await shot(mark(lg, 0.6, AMBER, "50%"), lg, lg, path.join(dir, "ic_launcher_round.png"));
  }

  // Splash for Android 7–11 (12+ uses the theme's icon and colour instead).
  for (const f of fs.readdirSync(RES).filter((n) => n.startsWith("drawable"))) {
    const file = path.join(RES, f, "splash.png");
    if (!fs.existsSync(file)) continue;
    const { w, h } = await (async () => {
      const p = await browser.newPage();
      const b64 = fs.readFileSync(file).toString("base64");
      const size = await p.evaluate(async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return { w: img.naturalWidth, h: img.naturalHeight };
      }, `data:image/png;base64,${b64}`);
      await p.close();
      return size;
    })();
    const s = Math.round(Math.min(w, h) * 0.28);
    await shot(
      `<div style="width:${w}px;height:${h}px;background:${PAPER};display:flex;align-items:center;justify-content:center">${mark(s, 0.6, AMBER, "22%")}</div>`,
      w, h, file, false,
    );
  }

  // Play Store: 512 px icon (Play rounds the corners) and the 1024×500 feature graphic.
  await shot(mark(512, 0.6, AMBER, "0"), 512, 512, path.join(PLAY, "icon-512.png"), false);
  await shot(
    `<div style="width:1024px;height:500px;background:${AMBER};display:flex;align-items:center;gap:56px;padding:0 96px;box-sizing:border-box">
       ${mark(220, 0.6, "rgba(250,247,242,0.12)", "22%")}
       <div>
         <div class="t" style="font-size:96px">Ridgeloom</div>
         <div style="font-family:Inter,sans-serif;font-weight:500;font-size:34px;color:${PAPER};opacity:.9;margin-top:18px">
           Ride Northeast India together
         </div>
       </div>
     </div>`,
    1024, 500, path.join(PLAY, "feature-graphic.png"), false,
  );
  // Website: tab icon, home-screen icons and the maskable icon (mark inside the 80% safe zone).
  await shot(mark(192, 0.6, AMBER, "22%"), 192, 192, path.join(WEB, "icons/icon-192.png"));
  await shot(mark(512, 0.6, AMBER, "22%"), 512, 512, path.join(WEB, "icons/icon-512.png"));
  await shot(mark(512, 0.42, AMBER, "0"), 512, 512, path.join(WEB, "icons/maskable-512.png"), false);
  await shot(mark(180, 0.6, AMBER, "0"), 180, 180, path.join(WEB, "icons/apple-touch-icon.png"), false);
  const fav = path.join(WEB, "favicon-32.tmp.png");
  await shot(mark(32, 0.68, AMBER, "22%"), 32, 32, fav);
  // favicon.ico holding one 32 px PNG (ICONDIR + ICONDIRENTRY + the PNG).
  const png = fs.readFileSync(fav);
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
  head.writeUInt8(32, 6); head.writeUInt8(32, 7); head.writeUInt8(0, 8); head.writeUInt8(0, 9);
  head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
  fs.writeFileSync(path.join(WEB, "favicon.ico"), Buffer.concat([head, png]));
  fs.unlinkSync(fav);

  await browser.close();
  console.log("done");
})();
