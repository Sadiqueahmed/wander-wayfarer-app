import { test, expect } from "./fixtures";

// R1.21b: while a page waits for its data, the footer used to sit mid-screen
// and then jump down. It now never starts above the bottom of the first screen.
test.describe("Footer while a page loads", () => {
  test("stays below the first screen and doesn't shift the page", async ({ page, api }) => {
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    // Every table waits, like a slow phone connection.
    api.on("GET", (u) => u.pathname.startsWith("/rest/v1/"), async () => {
      await held;
      return [];
    });

    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
          if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });

    await page.goto("/community/post/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee");
    const footer = page.locator("footer").last();
    await expect(footer).toBeAttached();

    const footerTop = () => footer.evaluate((el) => el.getBoundingClientRect().top - window.innerHeight);
    expect(await footerTop()).toBeGreaterThanOrEqual(0);

    release();
    await page.waitForLoadState("networkidle");
    expect(await footerTop()).toBeGreaterThanOrEqual(0);
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls).toBeLessThan(0.1);

    // Still reachable at the bottom of the page.
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.getByRole("link", { name: "About us" })).toBeInViewport();
  });
});
