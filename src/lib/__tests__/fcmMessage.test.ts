import { describe, expect, it } from "vitest";
import { fcmMessage, safeImageUrl, type AppPush } from "../../../supabase/functions/_shared/fcmMessage";

const push = (over: Partial<AppPush> = {}): AppPush => ({
  title: "Asha commented on your post",
  body: "See you at Sela",
  channel: "community",
  url: "/community/post/p1",
  tag: "post-p1",
  data: { type: "comment", id: "n1" },
  rich: { avatar: "https://cdn.example.com/a.jpg", image: "https://cdn.example.com/p.jpg" },
  ...over,
});

describe("fcmMessage", () => {
  it("sends older builds a plain notification message, without the rich extras", () => {
    const m = fcmMessage("tok", push({ count: 3 }), false);
    expect(m.notification).toEqual({ title: "Asha commented on your post", body: "See you at Sela" });
    expect(m.data).toEqual({ url: "/community/post/p1", type: "comment", id: "n1" });
    expect(m.android.notification).toMatchObject({ channel_id: "community", tag: "post-p1", notification_count: 3 });
    expect(JSON.stringify(m)).not.toContain("avatar");
  });

  it("sends a rich phone a data-only message the app builds itself", () => {
    const m = fcmMessage("tok", push({ count: 2 }), true);
    expect(m.notification).toBeUndefined();
    expect(m.android.notification).toBeUndefined();
    expect(m.android.priority).toBe("HIGH");
    expect(m.data).toMatchObject({
      rl: "1",
      title: "Asha commented on your post",
      body: "See you at Sela",
      channel: "community",
      url: "/community/post/p1",
      tag: "post-p1",
      count: "2",
      type: "comment",
      id: "n1",
      avatar: "https://cdn.example.com/a.jpg",
      image: "https://cdn.example.com/p.jpg",
    });
    // FCM data values must all be strings.
    for (const v of Object.values(m.data)) expect(typeof v).toBe("string");
  });

  it("keeps SOS and ride alerts plain even on a rich phone", () => {
    for (const channel of ["sos", "ride_alerts"] as const) {
      const m = fcmMessage("tok", push({ channel }), true);
      expect(m.notification).toBeDefined();
      expect(m.data.rl).toBeUndefined();
    }
  });

  it("leaves out a count of one and pictures that aren't https", () => {
    const m = fcmMessage("tok", push({ count: 1, rich: { avatar: "http://x.com/a.jpg", image: null } }), true);
    expect(m.data.count).toBeUndefined();
    expect(m.data.avatar).toBeUndefined();
    expect(m.data.image).toBeUndefined();
  });

  it("is silent in quiet hours on the plain path", () => {
    const m = fcmMessage("tok", push({ channel: "quiet" }), false);
    expect(m.android.notification?.default_sound).toBe(false);
  });
});

describe("safeImageUrl", () => {
  it("allows https links only", () => {
    expect(safeImageUrl("https://a.supabase.co/storage/v1/object/public/x.jpg")).toBe("https://a.supabase.co/storage/v1/object/public/x.jpg");
    expect(safeImageUrl("http://a.com/x.jpg")).toBeNull();
    expect(safeImageUrl("javascript:alert(1)")).toBeNull();
    expect(safeImageUrl("/images/x.jpg")).toBeNull();
    expect(safeImageUrl("https://a.com/x y.jpg")).toBeNull();
    expect(safeImageUrl(null)).toBeNull();
    expect(safeImageUrl(`https://a.com/${"x".repeat(1200)}`)).toBeNull();
  });
});
