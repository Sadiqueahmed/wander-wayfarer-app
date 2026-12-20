import { test, expect } from "./fixtures";

/**
 * R1.62 Full-width website: on wide screens every page uses the whole window.
 * The header logo and the page title start on one line (the shared gutter),
 * the title's page block spans the window, and nothing scrolls sideways.
 * Map pages (Explore, Cafes) put the map beside the content, so only the line
 * is checked there.
 */
const PAGES = ["/", "/stays", "/community", "/road", "/festivals", "/stories", "/about", "/privacy", "/permits"];
const MAP_PAGES = ["/explore", "/cafes"];

for (const width of [1920, 2560]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 1000 } });

    for (const path of [...PAGES, ...MAP_PAGES]) {
      test(`${path} fills the window and lines up with the logo`, async ({ page, isMobile }) => {
        test.skip(isMobile, "Wide screens only; phones have their own 360px guard.");
        await page.goto(path);
        const h1 = page.locator("h1:visible").first();
        await expect(h1).toBeVisible();
        const m = await h1.evaluate((el) => {
          const logo = document.querySelector('header a[href="/"]')!.getBoundingClientRect();
          const block = (el.closest(".page-wrap, .page-gutter") ?? el).getBoundingClientRect();
          return {
            logoLeft: logo.left,
            titleLeft: el.getBoundingClientRect().left,
            blockWidth: block.width,
            overflow: document.documentElement.scrollWidth - window.innerWidth,
          };
        });
        expect(Math.abs(m.logoLeft - m.titleLeft)).toBeLessThanOrEqual(2);
        expect(m.overflow).toBeLessThanOrEqual(0);
        if (!MAP_PAGES.includes(path)) expect(m.blockWidth).toBeGreaterThan(width * 0.9);
      });
    }
  });
}
