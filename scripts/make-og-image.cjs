// Draws the link-preview card (og:image) that WhatsApp, Facebook and X show
// when someone shares the site: the misty mountain road, with the brand on a
// dark-green panel on the left. The photo is the old card's (it had "TripWeave"
// drawn on it; the panel covers that), so the file it reads is kept in
// scripts/assets/.
// Usage: PW=<path to the playwright package> node scripts/make-og-image.cjs
// Writes public/og-image-v2.jpg. If you change the card, bump the file name
// (v3, …) and update index.html, because apps cache previews by URL.
const { chromium } = require(process.env.PW || "playwright");
const path = require("path");
const fs = require("fs");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "public/og-image-v2.jpg");
const PHOTO = "data:image/jpeg;base64," +
  fs.readFileSync(path.join(__dirname, "assets/og-photo.jpg")).toString("base64");
const MARK = "data:image/svg+xml;base64," +
  fs.readFileSync(path.join(ROOT, "src/assets/brand/mark-cream.svg")).toString("base64");

const GREEN = "#123a2a";
const CREAM = "#F5EFEB";

const html = `<!doctype html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Merriweather:wght@900&family=Inter:wght@500&display=block" rel="stylesheet">
<style>
  html,body{margin:0;width:1200px;height:630px;overflow:hidden}
  .bg{position:absolute;inset:0;background:url(${PHOTO}) center/cover}
  /* Solid over the old lettering (x 80–550), then fading into the photo. */
  .panel{position:absolute;inset:0;background:linear-gradient(90deg,
    ${GREEN} 0%, ${GREEN} 50%, rgba(18,58,42,.85) 58%, rgba(18,58,42,0) 72%)}
  .text{position:absolute;left:84px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center}
  .mark{width:120px;height:auto;display:block;margin-bottom:30px}
  .name{font-family:Merriweather,serif;font-weight:900;font-size:92px;letter-spacing:-.015em;color:${CREAM};line-height:1}
  .tag{font-family:Inter,sans-serif;font-weight:500;font-size:30px;color:${CREAM};opacity:.9;margin-top:22px}
</style></head><body>
  <div class="bg"></div><div class="panel"></div>
  <div class="text">
    <img class="mark" src="${MARK}">
    <div class="name">Ridgeloom</div>
    <div class="tag">Plan your Northeast India road trip</div>
  </div>
</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: OUT, type: "jpeg", quality: 85 });
  await browser.close();
  console.log("wrote", path.relative(ROOT, OUT), fs.statSync(OUT).size, "bytes");
})();
