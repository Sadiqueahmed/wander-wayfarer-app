import { test, expect, signIn, toast } from "./fixtures";

/**
 * /delete-account (R1.26 b4) is the web link Google Play asks for: it must
 * work signed out, and signed in it deletes the account right there.
 */
test.describe("Delete account page", () => {
  test("signed out: shows the steps, what's kept and a sign-in link back here", async ({ page }) => {
    await page.goto("/delete-account");
    await expect(page.getByRole("heading", { level: 1, name: "Delete your Ridgeloom account" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /What gets deleted/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /What we keep/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /ridgeloom@/ }).first()).toBeVisible();

    const signInLink = page.getByRole("link", { name: "Sign in to delete your account" });
    await expect(signInLink).toHaveAttribute("href", "/auth?redirect=%2Fdelete-account");
  });

  test("signed in: deletes the account from the page", async ({ page, context, api }) => {
    await signIn(context, api);
    api.fn("delete-account", () => ({ ok: true }));
    api.auth("POST", "logout", () => ({ status: 204, json: {} }));

    await page.goto("/delete-account");
    await expect(page.getByRole("link", { name: "Sign in to delete your account" })).toHaveCount(0);
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByRole("button", { name: "Delete forever" }).click();

    await expect(toast(page, "Your account is deleted")).toBeVisible();
    expect(api.sent("POST", "/functions/v1/delete-account")[0]?.body).toMatchObject({ confirm: "DELETE" });
  });
});

test("sign-up shows the 18+ and Terms line", async ({ page }) => {
  await page.goto("/auth");
  await expect(page.getByText(/confirm you're 18\+/)).toBeVisible();
  await page.getByRole("tab", { name: "Create account" }).click();
  const line = page.getByRole("tabpanel").getByText(/By continuing you confirm you're 18\+/);
  await expect(line).toBeVisible();
  await expect(line.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  await expect(line.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
});
