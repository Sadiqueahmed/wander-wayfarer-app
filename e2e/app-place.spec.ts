import { test, expect, asApp, signIn } from "./fixtures";

/**
 * P11.8 B3: a place in the app (06-place). A photo under the floating bar
 * (back, share), the name over its foot, real chips (the state's permit from
 * its guide), Before you ride, and a bottom bar in place of the tabs.
 * The website's place page is unchanged.
 */

const MECHUKA = {
  id: "d0000000-0000-4000-8000-0000000000b3",
  slug: "mechuka",
  name: "Mechuka",
  location: "Shi Yomi",
  state: "Arunachal Pradesh",
  category: "valley",
  description:
    "A wide valley near the border, a long ride from Aalo. The Siyom river runs through the valley floor, and the Samten Yongcha monastery sits above the town. Wooden houses, yak pastures and a small airstrip sit along the river, and the road in is long and rough.",
  best_time: "Oct–Apr",
  duration: "2–3 days",
  entry_fee: null,
  biker_friendly: true,
  rating: null,
  review_count: 0,
  highlights: ["Samten Yongcha monastery", "Siyom river"],
  images: ["/images/destinations/mechuka.webp", "/images/destinations/anini.webp"],
  image_credits: [],
  coordinates: null,
  discovery_status: null,
  added_by: null,
  is_featured: true,
};

test.describe("App place screen", () => {
  test.beforeEach(async ({ api }) => {
    api.rest("GET", "destinations", ({ url }) => (url.searchParams.get("slug") === "eq.mechuka" ? [MECHUKA] : []));
  });

  test("photo header, name, permit chip, Before you ride, and a bottom bar instead of tabs", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore/mechuka");
    const screen = page.getByTestId("app-place");
    await expect(screen.getByRole("heading", { level: 1, name: "Mechuka" })).toBeVisible();
    await expect(screen).toContainText("Valley · Shi Yomi, Arunachal Pradesh");
    const chips = page.getByTestId("place-chips");
    await expect(chips).toContainText("Arunachal ILP");
    await expect(chips).toContainText("Oct–Apr");
    await expect(screen.getByRole("button", { name: "1 / 2 photos" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Before you ride" })).toBeVisible();

    // The bar floats over the photo with back and share; the tabs give way to the action bar.
    const bar = page.locator("header").first();
    await expect(bar).toHaveAttribute("data-over-photo", "true");
    await expect(bar.getByRole("button", { name: "Back" })).toBeVisible();
    await expect(bar.getByRole("button", { name: "Share" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    const actions = page.getByTestId("place-actions");
    await expect(actions.getByRole("link", { name: "Stays nearby" })).toHaveAttribute("href", "/stays?state=Arunachal%20Pradesh");
    await expect(actions.getByRole("link", { name: "Plan a trip" })).toHaveAttribute("href", /\/plan\?.*to=Mechuka/);

    // Scrolled past the photo: the bar turns solid with the place's name.
    await page.mouse.wheel(0, 900);
    await expect(bar).not.toHaveAttribute("data-over-photo", "true");
    await expect(bar.getByText("Mechuka", { exact: true })).toBeVisible();
  });

  test("Read more opens the long description, and Save toggles", async ({ page, context, api }) => {
    await signIn(context, api);
    let saved = false;
    api.rest("POST", "saved_items", () => {
      saved = true;
      return { status: 201, json: [] };
    });
    api.rest("GET", "saved_items", () => (saved ? [{ kind: "place", item_id: MECHUKA.id, created_at: "2026-12-18T00:00:00Z" }] : []));
    await asApp(page);
    await page.goto("/explore/mechuka");
    await page.getByRole("button", { name: "Read more" }).click();
    await expect(page.getByRole("button", { name: "Show less" })).toBeVisible();
    const save = page.getByTestId("place-actions").getByRole("button", { name: "Save Mechuka" });
    await save.click();
    await expect(page.getByTestId("place-actions").getByRole("button", { name: "Remove Mechuka from saved" })).toHaveAttribute("aria-pressed", "true");
  });

  test("leaving the place brings the tabs back", async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    await page.goto("/explore/mechuka");
    await expect(page.getByTestId("app-place")).toBeVisible();
    await page.locator("header").first().getByRole("button", { name: "Back" }).click();
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  });

  test("the website's place page is unchanged", async ({ page }) => {
    await page.goto("/explore/mechuka");
    await expect(page.getByRole("heading", { level: 1, name: "Mechuka" })).toBeVisible();
    await expect(page.getByTestId("app-place")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Plan a trip here" })).toBeVisible();
  });
});
