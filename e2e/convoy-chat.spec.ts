import type { Page } from "@playwright/test";
import { test, expect, signIn, RIDER, type Api } from "./fixtures";

/** Convoy chat (R3.2): the convoy page opens it, it sits in the inbox, its info sheet points back at the convoy. */

const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ASHA = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const CONVOY_ID = "c0000000-0000-4000-8000-000000000052";
const CHAT = "55555555-5555-4555-8555-555555555555";
const WHATSAPP = "https://chat.whatsapp.com/AbCdEfGhIjKlMn";
const FESTIVAL = {
  id: "f0000000-0000-4000-8000-000000000001",
  slug: "hornbill-festival-2026",
  name: "Hornbill Festival",
  edition_year: 2026,
  start_date: "2026-12-01",
  end_date: "2026-12-10",
  state: "Nagaland",
  plan_destination: "Kohima, Nagaland",
};

const noSideScroll = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

const going = (id: string, name: string) => ({ user_id: id, status: "going", profile: { full_name: name, avatar_url: null } });

const convoy = (over: Record<string, unknown> = {}) => ({
  id: CONVOY_ID,
  community_id: null,
  creator_id: OTHER,
  title: "Guwahati to Kohima",
  description: null,
  event_date: hours(30),
  end_date: hours(80),
  location: "Paltan Bazaar, Guwahati",
  event_type: "convoy",
  festival_id: FESTIVAL.id,
  max_attendees: null,
  cover_image_url: null,
  meeting_lat: null,
  meeting_lng: null,
  night_stop: null,
  vehicles: ["bike"],
  pillion_seats: null,
  route: null,
  created_at: "2026-11-17T10:00:00Z",
  updated_at: "2026-11-17T10:00:00Z",
  creator: { full_name: "Other Rider", avatar_url: null },
  rsvps: [going(OTHER, "Other Rider"), going(RIDER.id, "Test Rider"), going(ASHA, "Asha Rai")],
  club: null,
  festival: FESTIVAL,
  ...over,
});

const chatRow = () => ({
  id: CHAT,
  kind: "convoy",
  title: "Guwahati to Kohima",
  participant_1: null,
  participant_2: null,
  created_at: minutesAgo(5000),
  last_message_at: minutesAgo(4),
  other_user_id: null,
  member_count: 3,
  my_role: "member",
  last_message: "Fuel stop at Nagaon",
  last_sender_id: OTHER,
  last_is_read: false,
  last_created_at: minutesAgo(4),
  unread_count: 1,
  event_id: CONVOY_ID,
});

function mockConvoy(api: Api, c: ReturnType<typeof convoy>, chatId: string | null, whatsapp: string | null = null) {
  api.rest("GET", "community_events", () => [c]);
  api.rest("GET", "convoy_links", () => (whatsapp ? [{ whatsapp_url: whatsapp }] : []));
  api.rpc("convoy_live_ride", () => ({ json: null }));
  api.rest("GET", "community_posts", () => []);
  api.rest("GET", "conversations", ({ url }) =>
    url.searchParams.get("event_id") === `eq.${CONVOY_ID}` && chatId ? [{ id: chatId }] : [],
  );
}

function mockChat(api: Api) {
  api.rpc("my_chats", () => [chatRow()]);
  api.rest("GET", "profiles", () => [
    { user_id: OTHER, full_name: "Other Rider", avatar_url: null, is_verified: false },
    { user_id: ASHA, full_name: "Asha Rai", avatar_url: null, is_verified: false },
    { user_id: RIDER.id, full_name: "Test Rider", avatar_url: null, is_verified: false },
  ]);
  api.rest("GET", "conversation_members", () => [
    { user_id: OTHER, role: "admin", joined_at: minutesAgo(5000) },
    { user_id: RIDER.id, role: "member", joined_at: minutesAgo(4000) },
    { user_id: ASHA, role: "member", joined_at: minutesAgo(3000) },
  ]);
  api.rest("GET", "direct_messages", ({ url }) =>
    url.searchParams.get("conversation_id") === `eq.${CHAT}`
      ? [
          { id: "m2", conversation_id: CHAT, sender_id: OTHER, content: "Fuel stop at Nagaon", is_read: false, created_at: minutesAgo(4) },
          { id: "m1", conversation_id: CHAT, sender_id: ASHA, content: "I'll bring the spare tube", is_read: false, created_at: minutesAgo(30) },
        ]
      : [],
  );
  api.rpc("mark_chat_read", () => null);
}

test.describe("Convoy chat", () => {
  test("a going rider opens the convoy chat from the convoy page", async ({ page, context, api }) => {
    await signIn(context, api);
    mockConvoy(api, convoy(), CHAT, WHATSAPP);
    mockChat(api);

    await page.goto(`/convoys/${CONVOY_ID}`);
    await expect(page.getByRole("heading", { name: "Convoy chat" })).toBeVisible();
    // The organiser's WhatsApp group stays as a second way in.
    await expect(page.getByRole("link", { name: /Open the WhatsApp group/ })).toHaveAttribute("href", WHATSAPP);
    // A Chat button up top too, so phones needn't scroll to the card.
    await expect(page.getByRole("button", { name: "Chat", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Open the convoy chat" }).click();

    await expect(page).toHaveURL(new RegExp(`/messages\\?chat=${CHAT}`));
    const thread = page.getByRole("region", { name: "Chat with Guwahati to Kohima" });
    await expect(thread.getByText("3 riders going")).toBeVisible();
    await expect(thread.getByText("Fuel stop at Nagaon")).toBeVisible();
    // Sender names on the bubbles, like a group.
    await expect(thread.getByText("Asha Rai", { exact: true })).toBeVisible();
    await expect.poll(() => api.sent("POST", "rpc/mark_chat_read").length).toBeGreaterThan(0);
    await noSideScroll(page);
  });

  test("the info sheet lists who's going and sends you back to the convoy", async ({ page, context, api }) => {
    await signIn(context, api);
    mockConvoy(api, convoy(), CHAT);
    mockChat(api);

    await page.goto(`/messages?chat=${CHAT}`);
    await page.getByRole("button", { name: "Guwahati to Kohima, convoy info" }).click();
    const info = page.getByRole("dialog", { name: "Convoy info" });
    await expect(info.getByRole("list", { name: "Riders going" }).getByRole("listitem")).toHaveCount(3);
    await expect(info.getByText("Organiser")).toBeVisible();
    // Nothing to manage here: membership follows the RSVPs.
    await expect(info.getByRole("button", { name: /Leave group|Add people|Rename group|Remove/ })).toHaveCount(0);
    await expect(info.getByText(/change your RSVP on the convoy page/)).toBeVisible();
    await info.getByRole("link", { name: "Open the convoy" }).click();
    await expect(page).toHaveURL(new RegExp(`/convoys/${CONVOY_ID}`));
    await expect(page.getByRole("heading", { level: 1, name: "Guwahati to Kohima" })).toBeVisible();
  });

  test("the convoy chat sits in the inbox with the sender's name", async ({ page, context, api }) => {
    await signIn(context, api);
    mockChat(api);
    await page.goto("/messages");
    const row = page.getByRole("button", { name: /Guwahati to Kohima/ });
    await expect(row).toBeVisible();
    await expect(row.getByText("Other: Fuel stop at Nagaon")).toBeVisible();
  });

  test("a rider who isn't going is told how to join", async ({ page, context, api }) => {
    await signIn(context, api);
    mockConvoy(api, convoy({ rsvps: [going(OTHER, "Other Rider")] }), null);

    await page.goto(`/convoys/${CONVOY_ID}`);
    await expect(page.getByText("Say you're going to join the convoy chat with everyone else who's going.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Open the convoy chat" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Chat", exact: true })).toHaveCount(0);
  });

  test("saying Going brings up the chat button", async ({ page, context, api }) => {
    await signIn(context, api);
    let rsvped = false;
    api.rest("GET", "community_events", () => [
      convoy({ rsvps: rsvped ? [going(OTHER, "Other Rider"), going(RIDER.id, "Test Rider")] : [going(OTHER, "Other Rider")] }),
    ]);
    api.rest("GET", "convoy_links", () => []);
    api.rpc("convoy_live_ride", () => ({ json: null }));
    api.rest("GET", "community_posts", () => []);
    api.rest("POST", "event_rsvps", () => {
      rsvped = true;
      return { status: 201, json: null };
    });
    // The database adds you to the chat when you say Going.
    api.rest("GET", "conversations", () => (rsvped ? [{ id: CHAT }] : []));

    await page.goto(`/convoys/${CONVOY_ID}`);
    await expect(page.getByText(/Say you're going to join the convoy chat/)).toBeVisible();
    await page.getByRole("button", { name: "Going", exact: true }).click();
    await expect(page.getByRole("button", { name: "Open the convoy chat" })).toBeVisible();
  });
});
