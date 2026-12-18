import { test, expect, asApp, signIn } from "./fixtures";

/** P11.8 A1: the app's own look (dark, Manrope titles, bundled Inter); the website is unchanged. */

const html = (page: import("@playwright/test").Page) => page.evaluate(() => document.documentElement.className);
const bodyFont = (page: import("@playwright/test").Page) => page.evaluate(() => getComputedStyle(document.body).fontFamily);
const bg = (page: import("@playwright/test").Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test.describe("App look", () => {
  test("the app starts dark, with the near-black canvas and its own fonts", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/festivals/dong-sunrise-2026");
    await expect(page.getByRole("heading", { level: 1, name: "Sunrise Festival, Dong" })).toBeVisible();
    expect(await html(page)).toMatch(/\bnative\b/);
    expect(await html(page)).toMatch(/\bdark\b/);
    expect(await bg(page)).toBe("rgb(14, 13, 12)");
    expect(await bodyFont(page)).toContain("Inter Variable");
    const title = await page.getByRole("heading", { level: 1 }).evaluate((el) => getComputedStyle(el).fontFamily);
    expect(title).toContain("Manrope Variable");
    await expect.poll(() => page.evaluate(() => document.fonts.check('800 16px "Manrope Variable"'))).toBe(true);
  });

  test("the app is always dark, even with Light saved from before, and offers no theme choice", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.addInitScript(() => localStorage.setItem("tw_theme", "light"));
    await page.goto("/festivals/dong-sunrise-2026");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await html(page)).toMatch(/\bdark\b/);
    expect(await bg(page)).toBe("rgb(14, 13, 12)");
    // The saved choice is left for the website.
    expect(await page.evaluate(() => localStorage.getItem("tw_theme"))).toBe("light");
    await page.goto("/me");
    await page.getByRole("button", { name: "Settings and more" }).click();
    const sheet = page.getByRole("dialog", { name: "Settings and more" });
    await expect(sheet.getByRole("link", { name: "Permits" })).toBeVisible();
    await expect(sheet.getByText("Theme", { exact: true })).toHaveCount(0);
  });

  test("the website keeps a saved Light", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.addInitScript(() => localStorage.setItem("tw_theme", "light"));
    await page.goto("/festivals/dong-sunrise-2026");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await html(page)).not.toMatch(/\bdark\b/);
  });

  test("the website keeps its look: no app class, its own fonts, follows the phone", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/festivals/dong-sunrise-2026");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await html(page)).not.toMatch(/\bnative\b/);
    expect(await html(page)).not.toMatch(/\bdark\b/);
    expect(await bodyFont(page)).not.toContain("Inter Variable");
    const title = await page.getByRole("heading", { level: 1 }).evaluate((el) => getComputedStyle(el).fontFamily);
    expect(title).toContain("DM Serif Display");
  });
});
