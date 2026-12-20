import { test, expect } from "./fixtures";

/**
 * R1.62b: a long trip name (owner's screenshot: "Arunodoi Path Ghoramara Road
 * 17a to Salar Jung Road") used to push the Plan page's five actions onto two
 * loose rows. The name now takes two lines at most and the actions stay in
 * one row; the workspace uses the whole window like Explore.
 */
const LONG = "Arunodoi Path Ghoramara Road 17a to Salar Jung Road via the Long Way Round";

for (const width of [1280, 1440, 1920]) {
  test(`at ${width}px a long trip name keeps the actions in one row`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Desktop layout; the phone has its own sheet.");
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/plan?template=tawang-sela");

    await page.getByRole("button", { name: "Trip tools" }).first().click();
    const name = page.getByRole("dialog").getByRole("textbox").first();
    await name.fill(LONG);
    await page.keyboard.press("Escape");

    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toHaveText(LONG);
    // At most two lines.
    const { height, line } = await h1.evaluate((el) => ({ height: el.getBoundingClientRect().height, line: parseFloat(getComputedStyle(el).lineHeight) }));
    expect(height).toBeLessThanOrEqual(line * 2 + 2);

    // All five actions on one row.
    const tops = await page
      .getByTestId("plan-actions")
      .getByRole("button")
      .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(tops).toHaveLength(5);
    expect(new Set(tops).size).toBe(1);

    // Header logo, page title and the workspace start on one line; no sideways scroll.
    const m = await page.evaluate(() => ({
      logo: document.querySelector('header a[href="/"]')!.getBoundingClientRect().left,
      title: document.querySelector("h1")!.getBoundingClientRect().left,
      tabs: document.querySelector('[role="tablist"]')!.getBoundingClientRect().left,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    expect(Math.abs(m.logo - m.title)).toBeLessThanOrEqual(2);
    expect(Math.abs(m.logo - m.tabs)).toBeLessThanOrEqual(2);
    expect(m.overflow).toBeLessThanOrEqual(0);
  });
}
