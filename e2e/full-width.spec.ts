import { test, expect } from "./fixtures";

/**
 * R1.62 Page frame. Pages sit in a centred frame that grows with the screen:
 * content = min(window − 2 gutters, clamp(1024, 80% of the window, 1536)).
 * The owner found edge-to-edge pages stretched (2026-12-20), and the old fixed
 * frame left big monitors mostly empty. The header follows the page, so the
 * logo sits above the title. Map pages (Explore, Cafes) run full width with
 * the same gutter, and the header follows them too.
 */
const PAGES = ["/", "/stays", "/community", "/road", "/festivals", "/stories", "/about", "/privacy", "/permits"];
const MAP_PAGES = ["/explore", "/cafes"];

const gutter = (w: number) => (w >= 1536 ? 48 : w >= 1024 ? 32 : w >= 640 ? 24 : 16);
const frame = (w: number) => Math.min(w - 2 * gutter(w), Math.min(Math.max(1024, w * 0.8), 1536));

for (const width of [1210, 1440, 1920, 2560]) {
  test.describe(`page frame at ${width}px`, () => {
    test.use({ viewport: { width, height: 1000 } });

    for (const path of [...PAGES, ...MAP_PAGES]) {
      test(`${path} lines up with the logo and fits the frame`, async ({ page, isMobile }) => {
        test.skip(isMobile, "Wide screens only; phones have their own 360px guard.");
        await page.goto(path);
        const h1 = page.locator("h1:visible").first();
        await expect(h1).toBeVisible();
        const m = await h1.evaluate((el) => {
          const logo = document.querySelector('header a[href="/"]')!.getBoundingClientRect();
          const wrap = el.closest(".page-wrap");
          const box = wrap?.getBoundingClientRect();
          const pad = wrap ? parseFloat(getComputedStyle(wrap).paddingLeft) : 0;
          return {
            logoLeft: logo.left,
            titleLeft: el.getBoundingClientRect().left,
            content: box ? box.width - 2 * pad : null,
            leftGap: box?.left ?? null,
            rightGap: box ? window.innerWidth - box.right : null,
            overflow: document.documentElement.scrollWidth - window.innerWidth,
          };
        });
        expect(Math.abs(m.logoLeft - m.titleLeft)).toBeLessThanOrEqual(2);
        expect(m.overflow).toBeLessThanOrEqual(0);
        if (!MAP_PAGES.includes(path)) {
          expect(m.content).not.toBeNull();
          expect(Math.abs(m.content! - frame(width))).toBeLessThanOrEqual(4);
          expect(Math.abs(m.leftGap! - m.rightGap!)).toBeLessThanOrEqual(2);
        }
      });
    }
  });
}
