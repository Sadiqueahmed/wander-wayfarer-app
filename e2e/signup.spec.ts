import { test, expect, toast } from "./fixtures";

test.describe("Create account", () => {
  test("creates an account and asks the rider to confirm their email", async ({ page, api }) => {
    api.auth("POST", "signup", ({ body }) => ({
      // Email confirmation is on: Supabase returns the user with no session.
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      aud: "authenticated",
      role: "authenticated",
      email: (body as { email: string }).email,
      user_metadata: (body as { data: object }).data,
      app_metadata: { provider: "email" },
      created_at: "2026-11-17T00:00:00Z",
      identities: [{ id: "x" }],
    }));
    api.rest("POST", "profiles", () => ({ status: 201, json: [] }));

    await page.goto("/auth");
    await page.getByRole("tab", { name: "Create account" }).click();
    await page.getByLabel("Your name").fill("Asha Rider");
    await page.getByLabel("Email").fill("asha@example.com");
    await page.getByLabel("Password", { exact: true }).fill("Ridge-loom9");
    await page.getByLabel("Confirm password").fill("Ridge-loom9");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(toast(page, "Account created")).toBeVisible();
    const [signup] = api.sent("POST", "/auth/v1/signup");
    expect(signup.body).toMatchObject({ email: "asha@example.com", password: "Ridge-loom9", data: { full_name: "Asha Rider" } });
    expect(api.sent("POST", "/rest/v1/profiles")[0]?.body).toMatchObject({ full_name: "Asha Rider" });
    // The page moves to Sign in with the new email filled in.
    await expect(page.getByRole("tab", { name: "Sign in" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel").getByLabel("Email")).toHaveValue("asha@example.com");
  });

  test("refuses a weak password before anything is sent", async ({ page, api }) => {
    await page.goto("/auth");
    await page.getByRole("tab", { name: "Create account" }).click();
    await page.getByLabel("Your name").fill("Asha Rider");
    await page.getByLabel("Email").fill("asha@example.com");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByLabel("Confirm password").fill("short");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText(/at least 8 characters/i).first()).toBeVisible();
    expect(api.sent("POST", "/auth/v1/signup")).toHaveLength(0);
  });

  test("an invite link with ?tab=signup opens on Create account", async ({ page }) => {
    await page.goto("/auth?tab=signup");
    await expect(page.getByRole("tab", { name: "Create account" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByLabel("Your name")).toBeVisible();
  });
});
