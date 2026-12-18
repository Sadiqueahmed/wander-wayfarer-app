import { test, expect, asApp, signIn, RIDER } from "./fixtures";

/** P11.8 B6b: the app's Messages (mockup 17-messages); the website is unchanged. */

const TENZIN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CHAT = "11111111-1111-4111-8111-111111111111";
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

test.describe("App Messages", () => {
  test.beforeEach(async ({ page, context, api }) => {
    await asApp(page);
    await signIn(context, api);
    api.rpc("my_conversations", () => [
      {
        id: CHAT,
        participant_1: RIDER.id,
        participant_2: TENZIN,
        created_at: minutesAgo(5000),
        last_message_at: minutesAgo(3),
        other_user_id: TENZIN,
        last_message: "Bikes go in the shed",
        last_sender_id: RIDER.id,
        last_is_read: true,
        last_created_at: minutesAgo(3),
        unread_count: 0,
      },
    ]);
    api.rest("GET", "profiles", () => [{ user_id: TENZIN, full_name: "Tenzin Dorjee", avatar_url: null, is_verified: false }]);
    api.rest("GET", "direct_messages", () => [
      { id: "m1", conversation_id: CHAT, sender_id: TENZIN, content: "Reached Dirang. Where are you staying?", is_read: true, created_at: minutesAgo(6) },
      { id: "m2", conversation_id: CHAT, sender_id: RIDER.id, content: "Bikes go in the shed", is_read: true, created_at: minutesAgo(3) },
    ]);
    api.rest("PATCH", "direct_messages", () => []);
  });

  test("the list: one title, New message on the bar", async ({ page }) => {
    await page.goto("/messages");
    const bar = page.locator("header").first();
    await expect(bar.getByText("Messages")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Messages" })).toHaveCount(0);
    await bar.getByRole("button", { name: "New message" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("an open chat: its own header is the top bar, no tabs, the time and Seen under the last bubble", async ({ page }) => {
    await page.goto("/messages");
    await page.getByText("Tenzin Dorjee").first().click();
    const chat = page.getByRole("region", { name: "Chat with Tenzin Dorjee" });
    await expect(chat.getByText("Bikes go in the shed")).toBeVisible();
    // Only the chat's own header: the app's bar and the tabs step aside.
    await expect(page.locator("header")).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    await expect(chat.getByRole("button", { name: "Back to chats" })).toBeVisible();
    await expect(chat.getByTestId("message-meta").filter({ hasText: /· Seen$/ })).toHaveCount(1);

    await chat.getByRole("button", { name: "Back to chats" }).click();
    await expect(page.locator("header").first().getByRole("button", { name: "New message" })).toBeVisible();
  });
});

test("the website's Messages keeps its title row", async ({ page, context, api }) => {
  await signIn(context, api);
  api.rpc("my_conversations", () => []);
  await page.goto("/messages");
  await expect(page.getByRole("heading", { level: 1, name: "Messages" })).toBeVisible();
});
