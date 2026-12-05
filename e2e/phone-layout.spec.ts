import { test, expect, signIn } from "./fixtures";

// R1.29d: most riders use a phone. At 360px (the narrowest common Android
// width) no page may scroll sideways, so a desktop change can't quietly
// break the phone layout. The audit behind this is docs/PHONE-AUDIT.md.

const PUBLIC = [
  "/", "/explore", "/festivals", "/stays", "/cultures", "/community", "/stories", "/permits",
  "/road", "/road/ride", "/plan", "/about", "/terms", "/privacy", "/guidelines", "/auth",
  "/welcome", "/feedback", "/delete-account", "/offline", "/no-such-page",
];
const SIGNED_IN = [
  "/me", "/profile", "/messages", "/notifications", "/saved",
  "/explore/add", "/road/help/add", "/stories/write",
];

/** Elements whose right edge passes the screen, outside any scroll or clip box. */
async function sticksOut(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const clipped = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (getComputedStyle(p).overflowX !== "visible") return true;
      }
      return false;
    };
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.right <= vw + 1 || clipped(el)) continue;
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || s.display === "none" || s.position === "fixed") continue;
      out.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} right=${Math.round(r.right)}`);
      if (out.length >= 5) break;
    }
    return { scrollWidth: document.documentElement.scrollWidth, vw, out };
  });
}

test.describe("Phone layout at 360px", () => {
  test.use({ viewport: { width: 360, height: 800 } });
  test.skip(({ isMobile }) => !isMobile, "phone project only");

  for (const path of PUBLIC) {
    test(`no sideways scroll: ${path}`, async ({ page, api: _api }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const r = await sticksOut(page);
      expect(r.out, `elements past the screen edge on ${path}`).toEqual([]);
      expect(r.scrollWidth).toBeLessThanOrEqual(r.vw);
    });
  }

  for (const path of SIGNED_IN) {
    test(`no sideways scroll, signed in: ${path}`, async ({ page, context, api }) => {
      await signIn(context, api);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const r = await sticksOut(page);
      expect(r.out, `elements past the screen edge on ${path}`).toEqual([]);
      expect(r.scrollWidth).toBeLessThanOrEqual(r.vw);
    });
  }
});
