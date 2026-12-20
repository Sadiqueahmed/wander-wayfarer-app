import { describe, expect, it } from "vitest";
import { chatLink, messagePush, messageText, messageWebPush, senderLabel } from "../../../supabase/functions/_shared/messagePush";
import { fcmMessage } from "../../../supabase/functions/_shared/fcmMessage";

const msg = {
  id: "m1",
  conversation_id: "c1",
  sender_id: "s1",
  content: "Reached Dirang, roads clear",
  created_at: "2026-12-20T10:00:00.000Z",
};

const base = { message: msg, senderName: "Asha", senderAvatar: "https://x.test/a.jpg", groupTitle: null, channel: "messages" as const, replyToken: "tok" };

describe("messagePush", () => {
  it("a 1-to-1 message: sender as title, the chat as link and tag", () => {
    const p = messagePush(base);
    expect(p.title).toBe("Asha");
    expect(p.body).toBe("Reached Dirang, roads clear");
    expect(p.url).toBe("/messages?chat=c1");
    expect(p.tag).toBe("chat-c1");
    expect(p.channel).toBe("messages");
    expect(p.data).toMatchObject({ kind: "msg", conv: "c1", mid: "m1", sender: "Asha", senderId: "s1", reply: "tok", ts: String(Date.parse(msg.created_at)) });
    expect(p.data?.group).toBeUndefined();
    expect(p.rich?.avatar).toBe("https://x.test/a.jpg");
  });

  it("a group message names the group", () => {
    const p = messagePush({ ...base, groupTitle: "Tawang crew" });
    expect(p.title).toBe("Asha · Tawang crew");
    expect(p.data?.group).toBe("Tawang crew");
  });

  it("no token, no reply button data", () => {
    expect(messagePush({ ...base, replyToken: null }).data?.reply).toBeUndefined();
  });

  it("rich phones get it data-only with everything the app needs", () => {
    const m = fcmMessage("t", messagePush(base), true);
    expect(m.notification).toBeUndefined();
    expect(m.data).toMatchObject({ rl: "1", kind: "msg", conv: "c1", reply: "tok", avatar: "https://x.test/a.jpg", channel: "messages" });
  });

  it("plain phones (older builds) get it on the channel they have", () => {
    const m = fcmMessage("t", messagePush(base), false);
    expect(m.notification).toEqual({ title: "Asha", body: "Reached Dirang, roads clear" });
    expect(m.android.notification?.channel_id).toBe("updates");
  });

  it("the website gets the chat link and tag", () => {
    const w = messageWebPush(messagePush(base), true);
    expect(w).toMatchObject({ title: "Asha", tag: "chat-c1", silent: true, data: { url: chatLink("c1"), type: "message", conv: "c1" } });
  });
});

describe("message text", () => {
  it("flattens, trims and clips", () => {
    expect(messageText("  hi\n\nthere\t ")).toBe("hi there");
    expect(messageText("")).toBe("New message");
    expect(messageText(null)).toBe("New message");
    const long = messageText("a".repeat(500));
    expect(long.length).toBe(300);
    expect(long.endsWith("…")).toBe(true);
  });

  it("a nameless sender is 'A rider'", () => {
    expect(senderLabel("  ")).toBe("A rider");
    expect(senderLabel(null)).toBe("A rider");
  });
});
