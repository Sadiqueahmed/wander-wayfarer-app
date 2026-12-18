import { test, expect, toast, signIn, RIDER, type Api } from "./fixtures";

/** Photo messages (R3.3): see a photo, open it, send one with or without a caption. */

const TENZIN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CHAT = "11111111-1111-4111-8111-111111111111";
const SUPABASE_STORAGE = /\/storage\/v1\/object\//;
const THEIR_PHOTO = `${CHAT}/${TENZIN}/9b2f4c1e-0000-4000-8000-000000000001.jpg`;
const THEIR_PLAIN = `${CHAT}/${TENZIN}/9b2f4c1e-0000-4000-8000-000000000002.jpg`;
// A real 1×1 PNG, so the phone-side shrink (createImageBitmap) works.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

function mockChat(api: Api, opts: { photosReady?: boolean } = {}) {
  api.rpc("my_chats", () => [
    {
      id: CHAT,
      kind: "direct",
      title: null,
      participant_1: RIDER.id,
      participant_2: TENZIN,
      created_at: minutesAgo(5000),
      last_message_at: minutesAgo(3),
      other_user_id: TENZIN,
      member_count: 2,
      my_role: "member",
      last_message: "📷 Photo",
      last_sender_id: TENZIN,
      last_is_read: false,
      last_created_at: minutesAgo(3),
      unread_count: 1,
      event_id: null,
    },
  ]);
  api.rest("GET", "profiles", () => [
    { user_id: TENZIN, full_name: "Tenzin Dorjee", avatar_url: null, is_verified: false },
    { user_id: RIDER.id, full_name: "Test Rider", avatar_url: null, is_verified: false },
  ]);
  api.rest("GET", "direct_messages", ({ url }) => {
    // The "does the database take photos yet" probe.
    if (url.searchParams.get("select") === "image_path") {
      return opts.photosReady === false
        ? { status: 400, json: { code: "42703", message: "column direct_messages.image_path does not exist" } }
        : [];
    }
    return [
      { id: "m3", conversation_id: CHAT, sender_id: TENZIN, content: "📷 Photo", image_path: THEIR_PLAIN, is_read: false, created_at: minutesAgo(3) },
      { id: "m2", conversation_id: CHAT, sender_id: TENZIN, content: "Sela top, 9 am", image_path: THEIR_PHOTO, is_read: true, created_at: minutesAgo(10) },
      { id: "m1", conversation_id: CHAT, sender_id: RIDER.id, content: "How's the pass?", image_path: null, is_read: true, created_at: minutesAgo(20) },
    ];
  });
  api.rest("PATCH", "direct_messages", () => []);
  // Signed links for the private bucket.
  api.on("POST", (u) => /\/storage\/v1\/object\/sign\/chat-photos\//.test(u.pathname), ({ url }) => ({
    json: { signedURL: `${url.pathname.replace("/storage/v1", "")}?token=t` },
  }));
}

test.describe("Photo messages", () => {
  test("a photo shows in the chat with its caption, and opens full screen", async ({ page, context, api }) => {
    await signIn(context, api);
    mockChat(api);
    await page.goto(`/messages?chat=${CHAT}`);

    const thread = page.getByRole("region", { name: "Chat with Tenzin Dorjee" });
    const photos = thread.getByRole("img", { name: "Photo from Tenzin Dorjee" });
    await expect(photos).toHaveCount(2);
    await expect(photos.first()).toHaveAttribute("src", /chat-photos\/.+token=t/);
    await expect(thread.getByText("Sela top, 9 am")).toBeVisible();
    // A photo sent without a caption shows just the photo, not "📷 Photo".
    await expect(thread.getByText("📷 Photo")).toHaveCount(0);

    await thread.getByRole("button", { name: "Open photo from Tenzin Dorjee" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("send a photo with a caption: shrunk, uploaded to the chat's folder, then the message", async ({ page, context, api }) => {
    await signIn(context, api);
    mockChat(api);
    api.on("POST", (u) => /\/storage\/v1\/object\/chat-photos\//.test(u.pathname), ({ url }) => ({
      json: { Key: url.pathname.replace("/storage/v1/object/", "") },
    }));
    api.rest("POST", "direct_messages", ({ body }) => ({
      status: 201,
      json: { id: "m9", is_read: false, created_at: new Date().toISOString(), ...(body as object) },
    }));
    await page.goto(`/messages?chat=${CHAT}`);

    const file = page.locator('input[type="file"]');
    await file.setInputFiles({ name: "pass.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByRole("img", { name: "Photo to send" })).toBeVisible();
    // Changed your mind: remove it, then pick it again.
    await page.getByRole("button", { name: "Remove photo" }).click();
    await expect(page.getByRole("img", { name: "Photo to send" })).toHaveCount(0);
    await file.setInputFiles({ name: "pass.png", mimeType: "image/png", buffer: PNG });

    const box = page.getByRole("textbox", { name: "Message" });
    await expect(box).toHaveAttribute("placeholder", "Add a caption");
    await box.fill("Snow at the top");
    await page.getByRole("button", { name: "Send" }).click();

    await expect.poll(() => api.calls.filter((c) => c.method === "POST" && /object\/chat-photos\//.test(c.url.pathname)).length).toBe(1);
    const upload = api.calls.find((c) => c.method === "POST" && /object\/chat-photos\//.test(c.url.pathname))!;
    expect(upload.url.pathname).toMatch(new RegExp(`/chat-photos/${CHAT}/${RIDER.id}/[0-9a-f-]{36}\\.jpg$`));
    await expect.poll(() => api.sent("POST", "direct_messages").length).toBe(1);
    const sent = api.sent("POST", "direct_messages")[0].body as Record<string, string>;
    expect(sent.content).toBe("Snow at the top");
    expect(sent.image_path).toBe(upload.url.pathname.replace("/storage/v1/object/chat-photos/", ""));
    await expect(page.getByRole("img", { name: "Photo to send" })).toHaveCount(0);
  });

  test("a photo alone is sent as 📷 Photo, so older apps show something", async ({ page, context, api }) => {
    await signIn(context, api);
    mockChat(api);
    api.on("POST", (u) => /\/storage\/v1\/object\/chat-photos\//.test(u.pathname), () => ({ json: { Key: "x" } }));
    api.rest("POST", "direct_messages", ({ body }) => ({
      status: 201,
      json: { id: "m9", is_read: false, created_at: new Date().toISOString(), ...(body as object) },
    }));
    await page.goto(`/messages?chat=${CHAT}`);
    await page.locator('input[type="file"]').setInputFiles({ name: "pass.png", mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: "Send" }).click();
    await expect.poll(() => api.sent("POST", "direct_messages").length).toBe(1);
    expect((api.sent("POST", "direct_messages")[0].body as Record<string, string>).content).toBe("📷 Photo");
  });

  test("when the upload fails the photo comes back to try again", async ({ page, context, api }) => {
    await signIn(context, api);
    mockChat(api);
    api.on("POST", (u) => SUPABASE_STORAGE.test(u.pathname) && /\/object\/chat-photos\//.test(u.pathname), () => ({
      status: 500,
      json: { error: "boom", message: "boom" },
    }));
    await page.goto(`/messages?chat=${CHAT}`);
    await page.locator('input[type="file"]').setInputFiles({ name: "pass.png", mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: "Send" }).click();
    await expect(toast(page, /Couldn't send the photo/)).toBeVisible();
    await expect(page.getByRole("img", { name: "Photo to send" })).toBeVisible();
    expect(api.sent("POST", "direct_messages")).toHaveLength(0);
  });

  test("before the photos migration there's no photo button", async ({ page, context, api }) => {
    await signIn(context, api);
    mockChat(api, { photosReady: false });
    await page.goto(`/messages?chat=${CHAT}`);
    await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add a photo" })).toHaveCount(0);
  });
});
