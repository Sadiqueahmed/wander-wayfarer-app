import type { Page } from "@playwright/test";
import { test, expect, signIn, RIDER } from "./fixtures";

/** Group chats (R3.1): inbox rows, sender names, creating a group, admin actions, leaving. */

const TENZIN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ASHA = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const KAREN = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"; // wrote in the group, then left
const GROUP = "33333333-3333-4333-8333-333333333333";
const NEW_GROUP = "44444444-4444-4444-8444-444444444444";
const CHAT_A = "22222222-2222-4222-8222-222222222222";

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

const noSideScroll = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

const groupRow = (over: Record<string, unknown> = {}) => ({
  id: GROUP,
  kind: "group",
  title: "Dawki run",
  participant_1: null,
  participant_2: null,
  created_at: minutesAgo(5000),
  last_message_at: minutesAgo(2),
  other_user_id: null,
  member_count: 3,
  my_role: "admin",
  last_message: "Leaving Shillong at 7",
  last_sender_id: TENZIN,
  last_is_read: false,
  last_created_at: minutesAgo(2),
  unread_count: 2,
  ...over,
});

test.describe("Group chats", () => {
  test.beforeEach(async ({ context, api }) => {
    await signIn(context, api);
    api.rpc("my_chats", () => [
      groupRow(),
      {
        id: CHAT_A,
        kind: "direct",
        title: null,
        participant_1: RIDER.id,
        participant_2: ASHA,
        created_at: minutesAgo(9000),
        last_message_at: minutesAgo(3000),
        other_user_id: ASHA,
        member_count: 2,
        my_role: "member",
        last_message: "Is the Sela road open?",
        last_sender_id: ASHA,
        last_is_read: false,
        last_created_at: minutesAgo(3000),
        unread_count: 1,
      },
    ]);
    api.rest("GET", "profiles", () => [
      { user_id: TENZIN, full_name: "Tenzin Dorjee", avatar_url: null, is_verified: true },
      { user_id: ASHA, full_name: "Asha Rai", avatar_url: null, is_verified: false },
      { user_id: KAREN, full_name: "Karen Lyngdoh", avatar_url: null, is_verified: false },
      { user_id: RIDER.id, full_name: "Test Rider", avatar_url: null, is_verified: false },
    ]);
    api.rest("GET", "conversation_members", () => [
      { user_id: RIDER.id, role: "admin", joined_at: minutesAgo(5000) },
      { user_id: TENZIN, role: "member", joined_at: minutesAgo(5000) },
      { user_id: ASHA, role: "member", joined_at: minutesAgo(4000) },
    ]);
    api.rest("GET", "direct_messages", ({ url }) =>
      url.searchParams.get("conversation_id") === `eq.${GROUP}`
        ? [
            { id: "g4", conversation_id: GROUP, sender_id: TENZIN, content: "Leaving Shillong at 7", is_read: false, created_at: minutesAgo(2) },
            { id: "g3", conversation_id: GROUP, sender_id: RIDER.id, content: "Count me in", is_read: false, created_at: minutesAgo(10) },
            { id: "g2", conversation_id: GROUP, sender_id: ASHA, content: "Dawki on Sunday?", is_read: false, created_at: minutesAgo(20) },
            { id: "g1", conversation_id: GROUP, sender_id: KAREN, content: "I made this group", is_read: false, created_at: minutesAgo(60) },
          ]
        : [],
    );
    api.rest("PATCH", "direct_messages", () => []);
    api.rpc("mark_chat_read", () => null);
    api.rest("GET", "friend_requests", () => [
      { id: "f1", sender_id: RIDER.id, receiver_id: TENZIN, status: "accepted", created_at: minutesAgo(9999) },
      { id: "f2", sender_id: ASHA, receiver_id: RIDER.id, status: "accepted", created_at: minutesAgo(9999) },
    ]);
  });

  test("a group sits in the inbox with its name, the sender and unread count", async ({ page }) => {
    await page.goto("/messages");
    const chats = page.getByRole("region", { name: "Chats" });
    const row = chats.getByRole("button", { name: /Dawki run/ });
    await expect(row).toContainText("Tenzin: Leaving Shillong at 7");
    await expect(row.getByLabel("2 unread")).toBeVisible();
    await expect(chats.getByRole("button", { name: /Asha Rai/ })).toContainText("Is the Sela road open?");
    await chats.getByRole("searchbox").fill("dawki");
    await expect(chats.getByRole("button", { name: /Dawki run/ })).toBeVisible();
    await expect(chats.getByRole("button", { name: /Asha Rai/ })).toHaveCount(0);
    await noSideScroll(page);
  });

  test("a group thread names each sender, even one who left, and marks read for you only", async ({ page, api }) => {
    await page.goto(`/messages?chat=${GROUP}`);
    const chat = page.getByRole("region", { name: "Chat with Dawki run" });
    await expect(chat.getByRole("button", { name: "Dawki run, group info" })).toContainText("3 members");
    const log = chat.getByRole("log", { name: "Messages" });
    await expect(log.getByText("Tenzin Dorjee", { exact: true })).toBeVisible();
    await expect(log.getByText("Asha Rai", { exact: true })).toBeVisible();
    await expect(log.getByText("Karen Lyngdoh", { exact: true })).toBeVisible();
    await expect(log.getByText("Count me in")).toBeVisible();
    // No "Seen" ticks in groups (nobody's read state is shown per message).
    await expect(log.getByLabel("Seen")).toHaveCount(0);
    await expect.poll(() => api.sent("POST", "rpc/mark_chat_read").length).toBeGreaterThan(0);
    expect(api.sent("POST", "rpc/mark_chat_read")[0].body).toEqual({ p_conversation: GROUP });
    // Groups never tick other people's messages as read.
    expect(api.sent("PATCH", "direct_messages")).toHaveLength(0);
    await noSideScroll(page);
  });

  test("New group: name it, pick friends, and the new chat opens", async ({ page, api }) => {
    api.rpc("create_group_chat", () => NEW_GROUP);
    await page.goto("/messages");
    await page.getByRole("button", { name: "New message" }).first().click();
    await page.getByRole("dialog", { name: "New message" }).getByRole("button", { name: /New group/ }).click();

    const sheet = page.getByRole("dialog", { name: "New group" });
    const create = sheet.getByRole("button", { name: "Create group" });
    await expect(create).toBeDisabled();
    await sheet.getByLabel("Group name").fill("  Sunday   riders ");
    await sheet.getByRole("checkbox", { name: /Tenzin Dorjee/ }).click();
    await sheet.getByRole("checkbox", { name: /Asha Rai/ }).click();
    await expect(sheet.getByText("2 picked")).toBeVisible();
    await create.click();

    await expect.poll(() => api.sent("POST", "rpc/create_group_chat").length).toBe(1);
    const body = api.sent("POST", "rpc/create_group_chat")[0].body as { p_title: string; p_members: string[] };
    expect(body.p_title).toBe("Sunday riders");
    expect([...body.p_members].sort()).toEqual([TENZIN, ASHA].sort());
    await expect(page).toHaveURL(new RegExp(`chat=${NEW_GROUP}`));
  });

  test("a database refusal shows in plain words", async ({ page, api }) => {
    api.rpc("create_group_chat", () => ({ status: 403, json: { code: "42501", message: "rate_limited" } }));
    await page.goto("/messages");
    await page.getByRole("button", { name: "New message" }).first().click();
    await page.getByRole("dialog", { name: "New message" }).getByRole("button", { name: /New group/ }).click();
    const sheet = page.getByRole("dialog", { name: "New group" });
    await sheet.getByLabel("Group name").fill("Too many");
    await sheet.getByRole("checkbox", { name: /Tenzin Dorjee/ }).click();
    await sheet.getByRole("button", { name: "Create group" }).click();
    await expect(page.getByText("You've started a lot of groups today. Try again tomorrow.")).toBeVisible();
  });

  test("an admin removes a member, and anyone can leave", async ({ page, api }) => {
    api.rpc("remove_group_member", () => null);
    api.rpc("leave_group_chat", () => null);
    await page.goto(`/messages?chat=${GROUP}`);
    await page.getByRole("button", { name: "Dawki run, group info" }).click();

    const info = page.getByRole("dialog", { name: "Group info" });
    const members = info.getByRole("list", { name: "Members" });
    await expect(members.getByRole("listitem")).toHaveCount(3);
    await expect(members.getByRole("listitem").first()).toContainText("You");
    await expect(members.getByRole("listitem").first()).toContainText("Admin");
    await expect(info.getByRole("button", { name: "Add people" })).toBeVisible();
    await expect(info.getByRole("button", { name: "Rename group" })).toBeVisible();

    await info.getByRole("button", { name: "Remove Tenzin Dorjee" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Remove Tenzin Dorjee?" });
    await confirm.getByRole("button", { name: "Remove" }).click();
    await expect.poll(() => api.sent("POST", "rpc/remove_group_member").length).toBe(1);
    expect(api.sent("POST", "rpc/remove_group_member")[0].body).toEqual({ p_conversation: GROUP, p_user: TENZIN });

    await info.getByRole("button", { name: "Leave group" }).click();
    await page.getByRole("alertdialog", { name: "Leave Dawki run?" }).getByRole("button", { name: "Leave" }).click();
    await expect.poll(() => api.sent("POST", "rpc/leave_group_chat").length).toBe(1);
    await expect(page).toHaveURL(/\/messages$/);
  });

  test("a member sees no admin controls", async ({ page, api }) => {
    api.rpc("my_chats", () => [groupRow({ my_role: "member" })]);
    await page.goto(`/messages?chat=${GROUP}`);
    await page.getByRole("button", { name: "Dawki run, group info" }).click();
    const info = page.getByRole("dialog", { name: "Group info" });
    await expect(info.getByRole("list", { name: "Members" }).getByRole("listitem")).toHaveCount(3);
    await expect(info.getByRole("button", { name: "Add people" })).toHaveCount(0);
    await expect(info.getByRole("button", { name: /Remove / })).toHaveCount(0);
    await expect(info.getByRole("button", { name: "Rename group" })).toHaveCount(0);
    await expect(info.getByRole("button", { name: "Leave group" })).toBeVisible();
  });
});

test.describe("Before the group chats migration", () => {
  test("the inbox falls back to 1-to-1 chats and offers no New group", async ({ page, context, api }) => {
    await signIn(context, api);
    api.rpc("my_chats", () => ({ status: 404, json: { code: "PGRST202", message: "Could not find the function public.my_chats" } }));
    api.rpc("my_conversations", () => [
      {
        id: CHAT_A,
        participant_1: RIDER.id,
        participant_2: ASHA,
        created_at: minutesAgo(9000),
        last_message_at: minutesAgo(30),
        other_user_id: ASHA,
        last_message: "Is the Sela road open?",
        last_sender_id: ASHA,
        last_is_read: false,
        last_created_at: minutesAgo(30),
        unread_count: 1,
      },
    ]);
    api.rest("GET", "profiles", () => [{ user_id: ASHA, full_name: "Asha Rai", avatar_url: null, is_verified: false }]);
    api.rest("GET", "friend_requests", () => [
      { id: "f2", sender_id: ASHA, receiver_id: RIDER.id, status: "accepted", created_at: minutesAgo(9999) },
    ]);
    await page.goto("/messages");
    await expect(page.getByRole("region", { name: "Chats" }).getByRole("button", { name: /Asha Rai/ })).toBeVisible();
    await page.getByRole("button", { name: "New message" }).first().click();
    const dialog = page.getByRole("dialog", { name: "New message" });
    await expect(dialog.getByRole("button", { name: /Asha Rai/ })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /New group/ })).toHaveCount(0);
  });
});
