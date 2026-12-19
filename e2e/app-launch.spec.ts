import { test, expect, asApp, signIn } from "./fixtures";

/** P11.8 B1 + B1b: the app opens on sign in / create account; nothing else until the rider has an account. */

test.describe("App launch screen", () => {
  test("signed out, the app opens on the launch screen", async ({ page }) => {
    await asApp(page);
    await page.goto("/");
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByRole("heading", { level: 1, name: "Ride the Northeast, together." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in with email" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create an account" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Terms" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Look around first" })).toHaveCount(0);
    // No tab bar on the launch screen.
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  });

  test("every signed-out screen goes to the launch screen, every time, and keeps where it was heading", async ({ page }) => {
    await asApp(page);
    await page.goto("/explore/mechuka");
    await expect(page).toHaveURL(/\/welcome\?redirect=%2Fexplore%2Fmechuka$/);
    await page.getByRole("button", { name: "Sign in with email" }).click();
    await expect(page).toHaveURL(/\/auth\?redirect=%2Fexplore%2Fmechuka$/);
    // Screens that always needed an account still open sign-in directly, keeping the link.
    await page.goto("/ride/join/ABC123");
    await expect(page).toHaveURL(/\/auth\?redirect=%2Fride%2Fjoin%2FABC123$/);
    // Not just the first launch.
    await page.goto("/explore");
    await expect(page).toHaveURL(/\/welcome\?redirect=%2Fexplore$/);
  });

  test("Create an account opens the sign-up tab", async ({ page }) => {
    await asApp(page);
    await page.goto("/welcome");
    await page.getByRole("button", { name: "Create an account" }).click();
    await expect(page).toHaveURL(/tab=signup/);
    await expect(page.getByRole("tab", { name: /create account/i })).toHaveAttribute("aria-selected", "true");
  });

  test("emergency numbers stay open signed out", async ({ page }) => {
    await asApp(page);
    await page.goto("/welcome");
    await page.getByRole("link", { name: "Emergency numbers" }).click();
    await expect(page).toHaveURL(/\/road$/);
    // The app's Ride tab (R1.58): Call 112 and Get help now, first thing.
    await expect(page.getByRole("link", { name: /Call 112/ })).toHaveAttribute("href", "tel:112");
    await page.getByTestId("ride-get-help").click();
    await expect(page.getByRole("dialog", { name: "Get help now" })).toBeVisible();
  });

  test("signed in, the launch screen never shows", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/");
    await expect(page).not.toHaveURL(/\/welcome/);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  });

  test("the website is not gated", async ({ page }) => {
    await page.goto("/explore");
    await expect(page).toHaveURL(/\/explore$/);
  });
});
