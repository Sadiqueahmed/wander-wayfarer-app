import type { Page } from "@playwright/test";
import { test, expect, signIn, RIDER } from "./fixtures";

/** Messages: nothing under the fixed header, a real chat layout, send with Enter, seen ticks, back on phones. */

const TENZIN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ASHA = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const CHAT_T = "11111111-1111-4111-8111-111111111111";
const CHAT_A = "22222222-2222-4222-8222-222222222222";

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

/** Like PostgREST: `order=created_at.desc` and `limit`. */
const pageOf = <T extends { created_at: string }>(rows: T[], url: URL) => {
  const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (url.searchParams.get("order") === "created_at.desc") sorted.reverse();
  const limit = Number(url.searchParams.get("limit") ?? Infinity);
  return sorted.slice(0, limit);
};

const headerBottom = (page: Page) =>
  page.locator("header").first().evaluate((el) => el.getBoundingClientRect().bottom);

const noSideScroll = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test.describe("Messages", () => {
  test.beforeEach(async ({ context, api }) => {
    await signIn(context, api);
    api.rpc("my_conversations", () => [
      {
        id: CHAT_T,
        participant_1: RIDER.id,
        participant_2: TENZIN,
        created_at: minutesAgo(5000),
        last_message_at: minutesAgo(3),
        other_user_id: TENZIN,
        last_message: "See you at Dirang",
        last_sender_id: RIDER.id,
        last_is_read: true,
        last_created_at: minutesAgo(3),
        unread_count: 0,
      },
      {
        id: CHAT_A,
        participant_1: RIDER.id,
        participant_2: ASHA,
        created_at: minutesAgo(9000),
        last_message_at: minutesAgo(3000),
        other_user_id: ASHA,
        last_message: "Is the Sela road open?",
        last_sender_id: ASHA,
        last_is_read: false,
        last_created_at: minutesAgo(3000),
        unread_count: 2,
      },
    ]);
    api.rest("GET", "profiles", () => [
      { user_id: TENZIN, full_name: "Tenzin Dorjee", avatar_url: null, is_verified: true },
      { user_id: ASHA, full_name: "Asha Rai", avatar_url: null, is_verified: false },
    ]);
    // Remembers what the test sends, like the real table, so the refetch after sending keeps it.
    const thread = [
      { id: "m1", conversation_id: CHAT_T, sender_id: TENZIN, content: "Leaving Bomdila at 7", is_read: true, created_at: minutesAgo(6) },
      { id: "m2", conversation_id: CHAT_T, sender_id: TENZIN, content: "Fuel up before Sela", is_read: true, created_at: minutesAgo(5) },
      { id: "m3", conversation_id: CHAT_T, sender_id: RIDER.id, content: "See you at Dirang", is_read: true, created_at: minutesAgo(3) },
    ];
    api.rest("GET", "direct_messages", ({ url }) =>
      url.searchParams.get("conversation_id") === `eq.${CHAT_T}` ? pageOf(thread, url) : [],
    );
    api.rest("PATCH", "direct_messages", () => []);
    api.rest("POST", "direct_messages", ({ body }) => {
      const row = {
        id: `m${thread.length + 1}`,
        conversation_id: CHAT_T,
        sender_id: RIDER.id,
        content: (body as { content: string }).content,
        is_read: false,
        created_at: new Date().toISOString(),
      };
      thread.push(row);
      return row;
    });
  });

  test("the inbox sits below the header, newest first, unread counted", async ({ page }) => {
    await page.goto("/messages");
    const title = page.getByRole("heading", { level: 1, name: "Messages" });
    await expect(title).toBeVisible();
    expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(await headerBottom(page));

    const chats = page.getByRole("region", { name: "Chats" });
    await expect(chats.getByRole("button", { name: /Tenzin Dorjee/ })).toContainText("You: See you at Dirang");
    await expect(chats.getByRole("button", { name: /Asha Rai/ })).toContainText("Is the Sela road open?");
    await expect(chats.getByLabel("2 unread").first()).toBeVisible();
    await noSideScroll(page);
    // The guide's floating button would sit on the Send button.
    await expect(page.getByRole("button", { name: /Ask the guide/i })).toHaveCount(0);
  });

  test("a long name and preview never push the inbox or the chat past the screen edge", async ({ page, api }) => {
    const LONG = "Tenzin Dorjee Wangchuk Thongdok Lhamo";
    api.rest("GET", "profiles", () => [
      { user_id: TENZIN, full_name: LONG, avatar_url: null, is_verified: true },
      { user_id: ASHA, full_name: "Asha Rai", avatar_url: null, is_verified: false },
    ]);
    const width = page.viewportSize()!.width;
    const rightEdge = async (loc: ReturnType<Page["locator"]>) => {
      const b = (await loc.boundingBox())!;
      return b.x + b.width;
    };

    await page.goto("/messages");
    const chats = page.getByRole("region", { name: "Chats" });
    await expect(chats.getByRole("button", { name: new RegExp(LONG) })).toBeVisible();
    // The page clips sideways overflow, so check edges, not scrollWidth.
    expect(await rightEdge(chats.getByRole("searchbox"))).toBeLessThanOrEqual(width);
    expect(await rightEdge(chats.getByLabel("2 unread").last())).toBeLessThanOrEqual(width);

    await chats.getByRole("button", { name: new RegExp(LONG) }).click();
    const thread = page.getByRole("region", { name: `Chat with ${LONG}` });
    expect(await rightEdge(thread.getByRole("textbox", { name: "Message" }))).toBeLessThanOrEqual(width);
    expect(await rightEdge(thread.getByText("See you at Dirang").last())).toBeLessThanOrEqual(width);
  });

  test("open a chat: day divider, seen tick, send with Enter, back to the list", async ({ page, api, isMobile }) => {
    await page.goto("/messages");
    await page.getByRole("button", { name: /Tenzin Dorjee/ }).click();
    await expect(page).toHaveURL(new RegExp(`chat=${CHAT_T}`));

    const thread = page.getByRole("region", { name: "Chat with Tenzin Dorjee" });
    // "Yesterday" too: just after midnight IST the seeded messages (3–6 min old) fall on the day before.
    await expect(thread.getByText(/^(Today|Yesterday)$/).first()).toBeVisible();
    await expect(thread.getByText("Fuel up before Sela")).toBeVisible();
    await expect(thread.getByLabel("Seen")).toBeVisible();

    // The chat header is one row, below the site header.
    const head = (await thread.locator("header").boundingBox())!;
    expect(head.y).toBeGreaterThanOrEqual((await headerBottom(page)) - 1);

    const box = thread.getByRole("textbox", { name: "Message" });
    await box.fill("Reached Dirang");
    if (isMobile) await thread.getByRole("button", { name: "Send" }).click();
    else await box.press("Enter");
    await expect(thread.getByText("Reached Dirang")).toBeVisible();
    await expect(box).toHaveValue("");
    await expect.poll(() => api.sent("POST", "direct_messages").length).toBe(1);
    expect(api.sent("POST", "direct_messages")[0].body).toMatchObject({ conversation_id: CHAT_T, content: "Reached Dirang" });
    // No client write to conversations: a database trigger moves last_message_at.
    expect(api.sent("PATCH", "conversations")).toHaveLength(0);
    await noSideScroll(page);

    if (isMobile) {
      // Full screen on phones: no bottom tabs, a back button to the list.
      await expect(page.getByRole("navigation").filter({ hasText: "Community" })).toHaveCount(0);
      await thread.getByRole("button", { name: "Back to chats" }).click();
      await expect(page.getByRole("region", { name: "Chats" })).toBeVisible();
    } else {
      // Desktop keeps the list beside the chat.
      await expect(page.getByRole("region", { name: "Chats" })).toBeVisible();
    }
  });

  test("a long chat opens on its newest messages, and Show earlier keeps your place", async ({ page, api }) => {
    // 250 messages, more than one page (200): the oldest 50 wait behind the button.
    const long = Array.from({ length: 250 }, (_, i) => ({
      id: `l${i + 1}`,
      conversation_id: CHAT_A,
      sender_id: i % 2 ? RIDER.id : ASHA,
      content: `Message ${i + 1}`,
      is_read: true,
      created_at: minutesAgo(3000 + 250 - i),
    }));
    api.rest("GET", "direct_messages", ({ url }) =>
      url.searchParams.get("conversation_id") === `eq.${CHAT_A}` ? pageOf(long, url) : [],
    );
    await page.goto(`/messages?chat=${CHAT_A}`);
    const thread = page.getByRole("region", { name: "Chat with Asha Rai" });
    await expect(thread.getByText("Message 250", { exact: true })).toBeInViewport();
    await expect(thread.getByText("Message 51", { exact: true })).toHaveCount(1);
    await expect(thread.getByText("Message 50", { exact: true })).toHaveCount(0);

    const earlier = thread.getByRole("button", { name: "Show earlier messages" });
    await earlier.scrollIntoViewIfNeeded();
    await earlier.click();
    await expect(thread.getByText("Message 1", { exact: true })).toHaveCount(1);
    // Everything is loaded, so the button goes; you stay where you were, not at the bottom.
    await expect(earlier).toHaveCount(0);
    await expect(thread.getByText("Message 51", { exact: true })).toBeInViewport();
    await expect(thread.getByText("Message 250", { exact: true })).not.toBeInViewport();
  });

  test("Shift+Enter adds a line instead of sending", async ({ page, api, isMobile }) => {
    test.skip(isMobile, "Phones use the Send button.");
    await page.goto(`/messages?chat=${CHAT_T}`);
    const box = page.getByRole("textbox", { name: "Message" });
    await box.fill("Line one");
    await box.press("Shift+Enter");
    await box.pressSequentially("Line two");
    await expect(box).toHaveValue("Line one\nLine two");
    expect(api.sent("POST", "direct_messages")).toHaveLength(0);
  });

  test("New message lists your friends", async ({ page, api }) => {
    api.rest("GET", "friend_requests", () => [
      { id: "f1", sender_id: RIDER.id, receiver_id: TENZIN, status: "accepted", created_at: minutesAgo(9999) },
    ]);
    await page.goto("/messages");
    await page.getByRole("button", { name: "New message" }).first().click();
    const dialog = page.getByRole("dialog", { name: "New message" });
    await expect(dialog.getByRole("button", { name: /Tenzin Dorjee/ })).toBeVisible();
  });
});

test.describe("Messages when chats can't load", () => {
  test("says so and offers Try again instead of claiming there are no chats", async ({ page, context, api }) => {
    await signIn(context, api);
    let down = true;
    api.rpc("my_conversations", () =>
      down
        ? { status: 503, json: { message: "upstream timeout" } }
        : [
            {
              id: CHAT_T,
              participant_1: RIDER.id,
              participant_2: TENZIN,
              created_at: minutesAgo(5000),
              last_message_at: minutesAgo(3),
              other_user_id: TENZIN,
              last_message: "See you at Dirang",
              last_sender_id: RIDER.id,
              last_is_read: true,
              last_created_at: minutesAgo(3),
              unread_count: 0,
            },
          ],
    );
    api.rest("GET", "profiles", () => [{ id: TENZIN, full_name: "Tenzin Dorjee", avatar_url: null, is_verified: false }]);

    await page.goto("/messages");
    const chats = page.getByRole("region", { name: "Chats" });
    await expect(chats.getByText("Couldn't load your chats")).toBeVisible({ timeout: 15_000 });
    await expect(chats.getByText("No chats yet")).toHaveCount(0);

    down = false;
    await chats.getByRole("button", { name: "Try again" }).click();
    await expect(chats.getByText("See you at Dirang")).toBeVisible();
    await expect(chats.getByText("Couldn't load your chats")).toHaveCount(0);
  });
});
