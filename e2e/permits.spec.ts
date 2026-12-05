import { test, expect, signIn, RIDER, type Api } from "./fixtures";

/**
 * R1.38: a permit is tracked and ticked off on its own card; nothing shows twice; the gate map follows the picks.
 * R1.39: states are picked on a tile map; "Your trip" panel (desktop) / trip bar (phone); pass-style cards.
 */

type Row = { id: string; user_id: string; state: string; status: string; applied_date: string | null; received_date: string | null; expiry_date: string | null; trip_date: string | null; created_at: string };

/** A tiny permit_status table: GET lists, POST adds, PATCH changes by id. */
function permitTable(api: Api, start: Partial<Row>[] = []) {
  let n = 0;
  const make = (r: Partial<Row>): Row => ({
    id: `00000000-0000-4000-8000-00000000000${++n}`,
    user_id: RIDER.id,
    state: "",
    status: "not_applied",
    applied_date: null,
    received_date: null,
    expiry_date: null,
    trip_date: null,
    created_at: "2026-12-01T10:00:00Z",
    ...r,
  });
  let rows = start.map(make);
  const idOf = (u: URL) => (u.searchParams.get("id") ?? "").replace(/^eq\./, "");
  api.rest("GET", "permit_status", () => rows);
  api.rest("POST", "permit_status", ({ body }) => {
    const added = make(body as Partial<Row>);
    rows = [added, ...rows];
    return [added];
  });
  api.rest("PATCH", "permit_status", ({ url, body }) => {
    rows = rows.map((r) => (r.id === idOf(url) ? { ...r, ...(body as object) } : r));
    return rows.filter((r) => r.id === idOf(url));
  });
}

test.describe("Permits in one place", () => {
  test("track, apply and get a permit on its card; other tracked permits listed once below", async ({ page, context, api }) => {
    await signIn(context, api);
    permitTable(api, [{ state: "Mizoram", status: "applied", applied_date: "2026-12-01" }]);

    await page.goto("/permits?states=arunachal-pradesh,nagaland,sikkim&from=2026-12-20&days=6");
    const card = page.locator("#permit-arunachal-pradesh");
    await card.getByRole("button", { name: "Track this permit" }).click();

    await expect(card.getByText("Your permit")).toBeVisible();
    await card.getByRole("button", { name: "I've applied" }).click();
    await expect(card.getByText("Applied", { exact: true }).first()).toBeVisible();

    await card.getByRole("button", { name: "I've got it" }).click();
    await card.getByLabel("Valid until (as printed on the permit)").fill("2026-12-30");
    await card.getByRole("button", { name: "Save" }).click();
    await expect(card.getByText("Got it", { exact: true })).toBeVisible();
    // Apply and Carry it are ticked off on the card's steps.
    await expect(card.getByLabel("Done")).toHaveCount(3);

    if (test.info().project.name === "desktop") {
      const panel = page.getByRole("complementary", { name: "Your trip at a glance" });
      await expect(panel.getByText("You need 3 permits")).toBeVisible();
      await expect(panel.getByText("1 of 3")).toBeVisible();
      await expect(panel.getByText("Next:")).toContainText("Nagaland");
    }

    // The Arunachal permit isn't repeated below; Mizoram (not picked) is.
    const others = page.locator("#mine");
    await expect(others.getByRole("heading", { name: "Other permits you're tracking" })).toBeVisible();
    await expect(others.getByText("Mizoram", { exact: true })).toBeVisible();
    await expect(others.getByText("Arunachal Pradesh", { exact: true })).toHaveCount(0);
  });

  test("with nothing picked, one tap shows the permits you're tracking", async ({ page, context, api }) => {
    await signIn(context, api);
    permitTable(api, [{ state: "Nagaland" }, { state: "Arunachal Pradesh" }]);

    await page.goto("/permits");
    await page.getByRole("button", { name: "Show the 2 permits I'm tracking" }).click();
    await expect(page).toHaveURL(/states=arunachal-pradesh%2Cnagaland|states=arunachal-pradesh,nagaland/);
    await expect(page.locator("#permit-nagaland").getByText("Your permit")).toBeVisible();
    await expect(page.locator("#mine")).toHaveCount(0);
  });

  test("gate map opens on the picked state, and is hidden when the trip crosses no gate", async ({ page, api }) => {
    api.rest("GET", "permit_status", () => []);
    await page.goto("/permits?states=nagaland");
    const gates = page.locator("#ilp-gates");
    await expect(gates.getByRole("button", { name: "Nagaland", pressed: true })).toBeVisible();

    await page.goto("/permits?states=sikkim");
    await expect(page.locator("#permit-sikkim")).toBeVisible();
    await expect(page.locator("#ilp-gates")).toHaveCount(0);
    // Signed out: a card offers sign-in instead of tracking.
    await expect(page.locator("#permit-sikkim").getByRole("link", { name: "Sign in to track it" })).toBeVisible();
  });

  test("pick states on the tile map; foreign nationals see the map recolour", async ({ page, api }) => {
    api.rest("GET", "permit_status", () => []);
    await page.goto("/permits");
    await page.getByRole("button", { name: "Nagaland, permit needed" }).click();
    await page.getByRole("button", { name: "Sikkim, some areas only" }).click();
    await expect(page).toHaveURL(/states=nagaland%2Csikkim|states=nagaland,sikkim/);
    await expect(page.getByRole("heading", { name: "Your 2 permits" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Nagaland, permit needed" })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Foreign nationals" }).click();
    await expect(page.getByRole("button", { name: "Sikkim, RAP needed" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Assam, no permit" })).toBeVisible();
    await expect(page.locator("#permit-sikkim").getByRole("link", { name: /Apply on e-FRRO/ })).toBeVisible();
  });

  test("phone: the trip bar sums up the trip and steps aside at the cards", async ({ page, api }) => {
    test.skip(test.info().project.name !== "phone", "phone only");
    api.rest("GET", "permit_status", () => []);
    await page.goto("/permits?states=arunachal-pradesh,nagaland&days=6");
    const bar = page.getByRole("button", { name: "2 permits for this trip. Show them." });
    await expect(bar).toBeVisible();
    await expect(bar).toContainText("₹700");
    await bar.click();
    await expect(bar).toBeHidden();
    await expect(page.locator("#permit-arunachal-pradesh")).toBeInViewport();
  });
});
