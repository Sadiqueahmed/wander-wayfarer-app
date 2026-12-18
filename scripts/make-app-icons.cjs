// Draws every icon from the brand mark (the R with mountains, traced from the
// owner's design, src/assets/brand/): cream on burnt orange for the Android
// launcher icons, splash screens, Play Store graphics, and the website's favicon
// and home-screen icons (public/). The header, footer and app bar use the
// orange mark through components/brand/BrandMark.
// Usage: PW=<path to the playwright package> node scripts/make-app-icons.cjs
// Re-run after changing the mark; it overwrites the files it makes.
// ONLY=splash remakes just the Android 7–11 splash images.
const { chromium } = require(process.env.PW || "playwright");
const path = require("path");
const fs = require("fs");

const BRAND = "#A8441C"; // burnt orange, from the logo design
// The app's near-black canvas (P11.8): the splash matches the dark boot screen,
// so there's no light flash at launch.
const CANVAS = "#0E0D0C";
const ONLY = process.env.ONLY;
const CREAM = "#F5EFEB";
const ROOT = path.resolve(__dirname, "..");
const RES = path.join(ROOT, "android/app/src/main/res");
const PLAY = path.join(ROOT, "docs/play");
const WEB = path.join(ROOT, "public");
const CREAM_MARK = "data:image/svg+xml;base64," +
  fs.readFileSync(path.join(ROOT, "src/assets/brand/mark-cream.svg")).toString("base64");

const FONT = `<link href="https://fonts.googleapis.com/css2?family=Merriweather:wght@900&family=Inter:wght@500&display=block" rel="stylesheet">`;
const page = (body, w, h) => `<!doctype html><html><head>${FONT}<style>
  html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:transparent}
  .t{font-family:Merriweather,serif;font-weight:900;letter-spacing:-.015em;color:${CREAM};line-height:1}
</style></head><body>${body}</body></html>`;

// The cream mark centred in a box. `share` is the mark's width as a share of the
// box. The mark is 1000×761, so its diagonal is 1.26 × its width: inside a
// circular safe zone of diameter D, the width can be at most D / 1.26.
const mark = (size, share, bg, radius) => `
  <div style="width:${size}px;height:${size}px;background:${bg};border-radius:${radius};
       display:flex;align-items:center;justify-content:center">
    <img src="${CREAM_MARK}" style="width:${Math.round(size * share)}px;height:auto;display:block">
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

  if (ONLY !== "splash") for (const [d, k] of Object.entries(DENSITIES)) {
    const dir = path.join(RES, `mipmap-${d}`);
    // Adaptive icon foreground: 108dp, the mark kept inside the 66dp safe circle (66 / 1.26 / 108 = 0.49).
    const fg = Math.round(108 * k);
    await shot(mark(fg, 0.48, "transparent", "0"), fg, fg, path.join(dir, "ic_launcher_foreground.png"));
    // Legacy icons (Android 7): 48dp rounded square and circle.
    const lg = Math.round(48 * k);
    await shot(mark(lg, 0.72, BRAND, "22%"), lg, lg, path.join(dir, "ic_launcher.png"));
    await shot(mark(lg, 0.68, BRAND, "50%"), lg, lg, path.join(dir, "ic_launcher_round.png"));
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
      `<div style="width:${w}px;height:${h}px;background:${CANVAS};display:flex;align-items:center;justify-content:center">${mark(s, 0.72, BRAND, "22%")}</div>`,
      w, h, file, false,
    );
  }

  if (ONLY === "splash") {
    await browser.close();
    console.log("done (splash only)");
    return;
  }

  // Play Store: 512 px icon (Play rounds the corners) and the 1024×500 feature graphic.
  await shot(mark(512, 0.72, BRAND, "0"), 512, 512, path.join(PLAY, "icon-512.png"), false);
  await shot(
    `<div style="width:1024px;height:500px;background:${BRAND};display:flex;align-items:center;gap:52px;padding:0 90px;box-sizing:border-box">
       ${mark(230, 0.92, "transparent", "0")}
       <div>
         <div class="t" style="font-size:92px">ridgeloom</div>
         <div style="font-family:Inter,sans-serif;font-weight:500;font-size:34px;color:${CREAM};opacity:.9;margin-top:20px">
           Ride Northeast India together
         </div>
       </div>
     </div>`,
    1024, 500, path.join(PLAY, "feature-graphic.png"), false,
  );
  // Website: tab icon, home-screen icons and the maskable icon (mark inside the 80% safe zone).
  await shot(mark(192, 0.72, BRAND, "22%"), 192, 192, path.join(WEB, "icons/icon-192.png"));
  await shot(mark(512, 0.72, BRAND, "22%"), 512, 512, path.join(WEB, "icons/icon-512.png"));
  // Maskable: the safe zone is the middle 80% circle (0.8 / 1.26 = 0.63).
  await shot(mark(512, 0.6, BRAND, "0"), 512, 512, path.join(WEB, "icons/maskable-512.png"), false);
  await shot(mark(180, 0.72, BRAND, "0"), 180, 180, path.join(WEB, "icons/apple-touch-icon.png"), false);
  const fav = path.join(WEB, "favicon-32.tmp.png");
  await shot(mark(32, 0.84, BRAND, "22%"), 32, 32, fav);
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
