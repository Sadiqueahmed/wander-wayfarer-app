import { test, expect, toast, signIn, RIDER, type Api } from "./fixtures";

/** R1.18: your own post has Edit and Delete; other riders' posts keep Report / Block. */

const MINE = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
const THEIRS = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const row = (id: string, user_id: string, content: string) => ({
  id,
  user_id,
  content,
  location: "Dirang",
  tags: [],
  created_at: "2026-11-20T10:00:00Z",
  updated_at: "2026-11-20T10:00:00Z",
  post_images: [],
  post_likes: [],
  post_comments: [],
});

/** A tiny posts table: GET lists it, PATCH and DELETE change it by id. */
function postsTable(api: Api) {
  let rows = [row(MINE, RIDER.id, "Sela Pass clear this mornin."), row(THEIRS, OTHER, "Bomdila fuel pump is open till 9.")];
  const idOf = (u: URL) => (u.searchParams.get("id") ?? "").replace(/^eq\./, "");
  api.rest("GET", "community_posts", ({ url }) => {
    const user = (url.searchParams.get("user_id") ?? "").replace(/^eq\./, "");
    return user ? rows.filter((r) => r.user_id === user) : rows;
  });
  api.rest("PATCH", "community_posts", ({ url, body }) => {
    rows = rows.map((r) => (r.id === idOf(url) ? { ...r, ...(body as object), updated_at: "2026-11-20T12:00:00Z" } : r));
    return rows.filter((r) => r.id === idOf(url));
  });
  api.rest("DELETE", "community_posts", ({ url }) => {
    const gone = rows.filter((r) => r.id === idOf(url));
    rows = rows.filter((r) => r.id !== idOf(url));
    return gone.map((r) => ({ id: r.id }));
  });
}

test.describe("Your own posts", () => {
  test("edit your post from the feed; other riders' posts don't offer it", async ({ page, context, api }) => {
    await signIn(context, api);
    postsTable(api);

    await page.goto("/community");
    const mine = page.getByRole("article", { name: "Post by Test Rider" });
    await expect(mine.getByText("Sela Pass clear this mornin.")).toBeVisible();
    const theirs = page.getByRole("article").filter({ hasText: "Bomdila fuel pump" });
    await expect(theirs.getByRole("button", { name: "Edit or delete your post" })).toHaveCount(0);
    await expect(theirs.getByRole("button", { name: /More options/ })).toBeVisible();

    await mine.getByRole("button", { name: "Edit or delete your post" }).click();
    await page.getByRole("menuitem", { name: "Edit post" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit your post" });
    await dialog.getByLabel("What you wrote").fill("Sela Pass clear this morning.");
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(toast(page, "Post updated.")).toBeVisible();
    await expect(dialog).toBeHidden();
    const [patch] = api.sent("PATCH", "/rest/v1/community_posts");
    expect(patch.url.searchParams.get("id")).toBe(`eq.${MINE}`);
    expect(patch.body).toEqual({ content: "Sela Pass clear this morning.", location: "Dirang" });
    await expect(mine.getByText("Sela Pass clear this morning.")).toBeVisible();
    await expect(mine.getByText("edited", { exact: true })).toBeVisible();
  });

  test("delete your post from the feed, after a confirm", async ({ page, context, api }) => {
    await signIn(context, api);
    postsTable(api);

    await page.goto("/community");
    const mine = page.getByRole("article", { name: "Post by Test Rider" });
    await mine.getByRole("button", { name: "Edit or delete your post" }).click();
    await page.getByRole("menuitem", { name: "Delete post" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Delete this post?" });
    await confirm.getByRole("button", { name: "Delete" }).click();

    await expect(toast(page, "Post deleted.")).toBeVisible();
    await expect(mine).toHaveCount(0);
    expect(api.sent("DELETE", "/rest/v1/community_posts")[0].url.searchParams.get("id")).toBe(`eq.${MINE}`);
    await expect(page.getByText("Bomdila fuel pump is open till 9.")).toBeVisible();
  });

  test("/me lists your posts with the same menu", async ({ page, context, api }) => {
    await signIn(context, api);
    postsTable(api);

    await page.goto("/me");
    const list = page.getByRole("list", { name: "Your posts" });
    await expect(list.getByText("Sela Pass clear this mornin.")).toBeVisible();
    await expect(list.getByText("Bomdila fuel pump")).toHaveCount(0);

    await list.getByRole("button", { name: "Edit or delete your post" }).click();
    await page.getByRole("menuitem", { name: "Delete post" }).click();
    await page.getByRole("alertdialog", { name: "Delete this post?" }).getByRole("button", { name: "Delete" }).click();
    await expect(toast(page, "Post deleted.")).toBeVisible();
    await expect(page.getByText("You haven't posted yet.")).toBeVisible();
  });
});
