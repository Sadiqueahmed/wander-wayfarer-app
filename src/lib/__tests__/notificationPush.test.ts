import { describe, expect, it } from "vitest";
import { pushFor, pushLink, type NotificationRow } from "../../../supabase/functions/_shared/notificationPush";
import { notificationLink } from "@/lib/notifications";

const row = (over: Partial<NotificationRow> = {}): NotificationRow => ({
  id: "n1",
  user_id: "u1",
  type: "comment",
  title: "Tenzin commented on your post",
  body: "See you at Sela!",
  link: null,
  post_id: null,
  actor_id: null,
  ...over,
});

describe("pushFor", () => {
  it("pushes what the bell says, opening the same place", () => {
    expect(pushFor(row({ post_id: "p1" }))).toEqual({
      title: "Tenzin commented on your post",
      body: "See you at Sela!",
      url: "/community/post/p1",
      tag: "post-p1",
      type: "comment",
    });
  });

  it("keeps someone-you-follow-posted in the bell only", () => {
    expect(pushFor(row({ type: "new-post", post_id: "p1" }))).toBeNull();
  });

  it("gives each non-comment push its own tag", () => {
    expect(pushFor(row({ type: "club-event", link: "/community/c1" }))?.tag).toBe("n-n1");
  });

  it("never opens another site, and falls back to the notifications page", () => {
    expect(pushFor(row({ type: "club-approved", link: "https://evil.example" }))?.url).toBe("/notifications");
    expect(pushFor(row({ type: "club-approved", link: "//evil.example" }))?.url).toBe("/notifications");
  });

  it("shortens long text and fills an empty title", () => {
    const p = pushFor(row({ title: "  ", body: "x".repeat(400) }))!;
    expect(p.title).toBe("Ridgeloom");
    expect(p.body).toHaveLength(180);
    expect(p.body.endsWith("…")).toBe(true);
  });
});

describe("pushLink matches the bell's notificationLink", () => {
  const cases: Partial<NotificationRow>[] = [
    { link: "/community/convoy/1" },
    { post_id: "p9" },
    { type: "friend-request" },
    { type: "friend-accepted", actor_id: "a1" },
    { type: "friend-accepted" },
    { type: "enquiry" },
    { type: "review" },
  ];
  it.each(cases)("%o", (over) => {
    const n = row({ type: "other", ...over });
    expect(pushLink(n)).toBe(notificationLink({ ...n, created_at: "2026-11-24T00:00:00Z" }));
  });
});

describe("pushFor titles", () => {
  it("drops a trailing ! from older rows", () => {
    expect(pushFor(row({ type: "friend-request", title: "New friend request!" }))?.title).toBe("New friend request");
  });
});
