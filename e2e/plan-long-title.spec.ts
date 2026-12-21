import { test, expect } from "./fixtures";

/**
 * A long trip name (owner's screenshot: "Arunodoi Path Ghoramara Road 17a to
 * Salar Jung Road") used to push the Plan page's five actions onto two loose
 * rows. The name now takes two lines at most and the actions stay in one row.
 * Page widths are unchanged (the owner prefers the framed design).
 */
const LONG = "Arunodoi Path Ghoramara Road 17a to Salar Jung Road via the Long Way Round";

for (const width of [1024, 1280, 1440, 1920]) {
  test(`at ${width}px a long trip name keeps the actions in one row`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Desktop layout; the phone has its own sheet.");
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/plan?template=tawang-sela");

    await page.getByRole("button", { name: "Trip tools" }).first().click();
    await page.getByRole("dialog").getByRole("textbox").first().fill(LONG);
    await page.keyboard.press("Escape");

    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toHaveText(LONG);
    const { height, line } = await h1.evaluate((el) => ({ height: el.getBoundingClientRect().height, line: parseFloat(getComputedStyle(el).lineHeight) }));
    expect(height).toBeLessThanOrEqual(line * 2 + 2);

    const tops = await page
      .getByTestId("plan-actions")
      .getByRole("button")
      .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(tops).toHaveLength(5);
    expect(new Set(tops).size).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}
