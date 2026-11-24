import type { Page, TestInfo } from "@playwright/test";
import { test, expect, toast, signIn, RIDER } from "./fixtures";

/** R1.13: find riders (and clubs) by name from the Community page, and hide yourself from it. */

const RAHUL = {
  user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  full_name: "Rahul Bora",
  avatar_url: null,
  location: "Tezpur",
  is_verified: true,
  mutual_count: 2,
  shared_club: "Brahmaputra Riders",
  friendship: "none",
  request_id: null,
};
const RAHUL_FRIEND = {
  ...RAHUL,
  user_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  full_name: "Rahul Das",
  is_verified: false,
  mutual_count: 0,
  shared_club: null,
  location: "Guwahati",
  friendship: "friends",
  request_id: "e0000000-0000-4000-8000-000000000001",
};
const CLUB = {
  id: "d0000000-0000-4000-8000-000000000001",
  name: "Rahul's Riders",
  category: "biker",
  community_type: "biker_club",
  city: "Jorhat",
  description: null,
  cover_image_url: null,
  member_count: 8,
  is_private: false,
};

const PLACEHOLDER = "Search riders, clubs and groups";

/** Desktop: type in the bar, results drop down. Phones: the bar opens a sheet. Returns where results show and the box. */
async function openSearch(page: Page, info: TestInfo) {
  if (info.project.name === "phone") {
    await page.getByRole("button", { name: PLACEHOLDER }).click();
    const sheet = page.getByRole("dialog", { name: "Find riders" });
    const box = sheet.getByRole("searchbox", { name: PLACEHOLDER });
    await expect(box).toBeFocused();
    return { scope: sheet, box };
  }
  const box = page.getByRole("combobox", { name: PLACEHOLDER });
  await box.click();
  return { scope: page.getByRole("region", { name: "Search results" }), box };
}

test.describe("Find riders", () => {
  test("search a name, see who they are, send a friend request", async ({ page, context, api }, info) => {
    await signIn(context, api);
    let sent = false;
    api.rest("GET", "communities", () => [CLUB]);
    api.rpc("search_riders", ({ body }) => {
      const q = (body as { q: string }).q;
      if (!/rahul/i.test(q)) return [];
      return [{ ...RAHUL, friendship: sent ? "sent" : "none" }, RAHUL_FRIEND];
    });
    api.rest("POST", "friend_requests", () => {
      sent = true;
      return { status: 201, json: null };
    });

    await page.goto("/community");
    const { scope: sheet, box } = await openSearch(page, info);

    // One letter isn't a search.
    await box.fill("r");
    await expect(sheet).toContainText("Type at least 2 letters");
    expect(api.sent("POST", "/rpc/search_riders")).toHaveLength(0);

    await box.fill("rahul");
    const rahul = sheet.getByRole("listitem").filter({ hasText: "Rahul Bora" });
    await expect(rahul).toContainText("2 mutual friends · Brahmaputra Riders");
    await expect(rahul.getByLabel("Verified")).toBeVisible();
    await expect(rahul.getByRole("link")).toHaveAttribute("href", `/user/${RAHUL.user_id}`);
    await expect(sheet.getByRole("listitem").filter({ hasText: "Rahul Das" })).toContainText("Friends");
    // The club matches too.
    await expect(sheet.getByRole("link", { name: /Rahul's Riders/ })).toHaveAttribute("href", `/community/${CLUB.id}`);

    await rahul.getByRole("button", { name: "Add Rahul Bora as a friend" }).click();
    await expect(toast(page, "Request sent!")).toBeVisible();
    const [req] = api.sent("POST", "/friend_requests");
    expect(req.body).toMatchObject({ sender_id: RIDER.id, receiver_id: RAHUL.user_id });
    await expect(rahul.getByRole("button", { name: "Requested" })).toBeDisabled();
  });

  test("signed out: clubs still show, riders ask you to sign in", async ({ page, api }, info) => {
    api.rest("GET", "communities", () => [CLUB]);
    await page.goto("/community");
    const { scope: sheet, box } = await openSearch(page, info);
    await box.fill("rahul");
    await expect(sheet.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(sheet.getByRole("link", { name: /Rahul's Riders/ })).toBeVisible();
    expect(api.sent("POST", "/rpc/search_riders")).toHaveLength(0);
  });

  test("the daily limit reads plainly", async ({ page, context, api }, info) => {
    await signIn(context, api);
    api.rpc("search_riders", () => ({
      status: 400,
      json: { code: "P0001", message: "Too many searches today. Try again tomorrow.", details: null, hint: null },
    }));
    await page.goto("/community");
    const { scope: sheet, box } = await openSearch(page, info);
    await box.fill("rahul");
    await expect(sheet).toContainText("You've searched a lot today");
  });

  test("the bar sits above the NERM banner; on desktop, Esc and a click elsewhere close the results", async ({ page, context, api }, info) => {
    await signIn(context, api);
    api.rpc("search_riders", () => [RAHUL]);
    await page.goto("/community");
    const bar = info.project.name === "phone" ? page.getByRole("button", { name: PLACEHOLDER }) : page.getByRole("combobox", { name: PLACEHOLDER });
    await expect(bar).toBeVisible();
    // The old round icon beside the title is gone.
    await expect(page.getByRole("button", { name: "Find riders and clubs" })).toHaveCount(0);
    const nerm = page.getByRole("link", { name: /See NERM/ }).first();
    if (await nerm.count()) {
      const [b, n] = await Promise.all([bar.boundingBox(), nerm.boundingBox()]);
      expect(b!.y).toBeLessThan(n!.y);
    }
    if (info.project.name === "phone") return;

    const results = page.getByRole("region", { name: "Search results" });
    await bar.fill("rahul");
    await expect(results.getByText("Rahul Bora")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(results).toHaveCount(0);
    await expect(bar).toBeFocused();

    await bar.click();
    await expect(results.getByText("Rahul Bora")).toBeVisible();
    await page.getByRole("heading", { level: 1, name: "Community" }).click();
    await expect(results).toHaveCount(0);

    // Opening a rider closes the results.
    await bar.click();
    await results.getByRole("link", { name: /Rahul Bora/ }).click();
    await expect(page).toHaveURL(new RegExp(`/user/${RAHUL.user_id}$`));
  });

  test("Settings → Friends: hide me from rider search", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rest("GET", "profiles", () => [{ hide_from_search: false, user_id: RIDER.id, full_name: "Test Rider" }]);
    await page.goto("/me?tab=friends");
    const toggle = page.getByRole("switch", { name: "Hide me from rider search" });
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await toggle.click();
    await expect(toast(page, "Hidden from rider search.")).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    const [patch] = api.sent("PATCH", "/profiles");
    expect(patch.body).toEqual({ hide_from_search: true });
  });
});
