import { test, expect, asApp } from "./fixtures";

/** P11.8 B1: the app's first launch (mockup 01-launch): one screen, sign in, create, or look around. */

test.describe("App launch screen", () => {
  test("first launch signed out shows the launch screen", async ({ page }) => {
    await asApp(page);
    await page.goto("/");
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByRole("heading", { level: 1, name: "Ride the Northeast, together." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in with email" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create an account" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Terms" })).toBeVisible();
    // No tab bar on the launch screen.
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  });

  test("Sign in with email opens sign-in, and the launch screen doesn't come back", async ({ page }) => {
    await asApp(page);
    await page.goto("/welcome");
    await page.getByRole("button", { name: "Sign in with email" }).click();
    await expect(page).toHaveURL(/\/auth\?redirect=%2F$/);
    await page.goto("/");
    await expect(page).not.toHaveURL(/\/welcome/);
  });

  test("Create an account opens the sign-up tab", async ({ page }) => {
    await asApp(page);
    await page.goto("/welcome");
    await page.getByRole("button", { name: "Create an account" }).click();
    await expect(page).toHaveURL(/tab=signup/);
    await expect(page.getByRole("tab", { name: /create account/i })).toHaveAttribute("aria-selected", "true");
  });

  test("Look around first goes Home as a guest", async ({ page }) => {
    await asApp(page);
    await page.goto("/welcome");
    await page.getByRole("button", { name: "Look around first" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  });
});
