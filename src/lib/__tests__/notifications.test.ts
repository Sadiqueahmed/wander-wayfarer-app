import { describe, expect, it } from "vitest";
import {
  dayGroup,
  notificationTitle,
  withNotificationId,
  groupByDay,
  isInternalPath,
  notificationKind,
  notificationLink,
  timeAgo,
  unreadLabel,
} from "@/lib/notifications";

const at = "2026-11-09T10:00:00Z";

describe("isInternalPath", () => {
  it("accepts app paths", () => {
    expect(isInternalPath("/community/abc?tab=members")).toBe(true);
    expect(isInternalPath("/me?tab=friends")).toBe(true);
  });
  it("rejects other sites and junk", () => {
    for (const p of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "", "/a b", null, undefined]) {
      expect(isInternalPath(p)).toBe(false);
    }
  });
});

describe("notificationLink", () => {
  it("prefers a stored in-app link", () => {
    expect(notificationLink({ type: "club-event", link: "/community/c1?tab=events", post_id: "p1", created_at: at })).toBe(
      "/community/c1?tab=events",
    );
  });
  it("ignores an unsafe stored link and falls back", () => {
    expect(notificationLink({ type: "comment", link: "//evil.com", post_id: "p1", created_at: at })).toBe("/community/post/p1");
  });
  it("sends post notifications to the post", () => {
    for (const type of ["comment", "mention", "new-post", "trip-join-request", "cost-sharing-reply"]) {
      expect(notificationLink({ type, post_id: "p9", created_at: at })).toBe("/community/post/p9");
    }
  });
  it("friend requests go to the friends list; accepted ones to the friend", () => {
    expect(notificationLink({ type: "friend-request", actor_id: "u1", created_at: at })).toBe("/me?tab=friends");
    expect(notificationLink({ type: "friend-accepted", actor_id: "u1", created_at: at })).toBe("/user/u1");
    expect(notificationLink({ type: "friend-accepted", created_at: at })).toBe("/me?tab=friends");
  });
  it("host updates go to the host dashboard", () => {
    for (const type of ["host", "enquiry", "review"]) expect(notificationLink({ type, created_at: at })).toBe("/host");
  });
  it("is null when there's nowhere to go", () => {
    expect(notificationLink({ type: "rental-lead", created_at: at })).toBeNull();
    expect(notificationLink({ type: "club-approved", created_at: at })).toBeNull();
  });
});

describe("notificationKind", () => {
  it("maps known types and falls back to other", () => {
    expect(notificationKind("club-request")).toBe("club");
    expect(notificationKind("club-event")).toBe("event");
    expect(notificationKind("review-reply")).toBe("review");
    expect(notificationKind("friend-accepted")).toBe("friend");
    expect(notificationKind("report-actioned")).toBe("safety");
    expect(notificationKind("something-new")).toBe("other");
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-11-09T12:00:00Z");
  it("reads naturally", () => {
    expect(timeAgo("2026-11-09T11:59:45Z", now)).toBe("just now");
    expect(timeAgo("2026-11-09T11:55:00Z", now)).toBe("5 min ago");
    expect(timeAgo("2026-11-09T09:00:00Z", now)).toBe("3 h ago");
    expect(timeAgo("2026-11-07T12:00:00Z", now)).toBe("2 d ago");
    expect(timeAgo("2026-11-01T12:00:00Z", now)).toBe("1 Nov");
  });
});

describe("dayGroup / groupByDay", () => {
  const now = new Date(2026, 10, 9, 15, 0); // local 9 Nov, 3 pm
  const local = (d: number, h = 9) => new Date(2026, 10, d, h, 0).toISOString();

  it("buckets by calendar day, not by 24 hours", () => {
    expect(dayGroup(local(9, 0), now)).toBe("Today");
    expect(dayGroup(local(8, 23), now)).toBe("Yesterday");
    expect(dayGroup(local(3), now)).toBe("This week");
    expect(dayGroup(local(2), now)).toBe("Earlier");
  });

  it("keeps order and skips empty groups", () => {
    const items = [local(9, 14), local(9, 8), local(5), local(1)].map((created_at, i) => ({ id: i, created_at }));
    const groups = groupByDay(items, now);
    expect(groups.map((g) => g.label)).toEqual(["Today", "This week", "Earlier"]);
    expect(groups[0].items.map((i) => i.id)).toEqual([0, 1]);
    expect(groupByDay([], now)).toEqual([]);
  });
});

describe("unreadLabel", () => {
  it("says how many", () => {
    expect(unreadLabel(0)).toBe("All read");
    expect(unreadLabel(3)).toBe("3 unread");
  });
});

describe("withNotificationId (R1.17)", () => {
  const id = "11111111-2222-3333-4444-555555555555";
  it("adds nid to a plain path", () => {
    expect(withNotificationId("/notifications", id)).toBe(`/notifications?nid=${id}`);
  });
  it("keeps the query and puts nid before the hash", () => {
    expect(withNotificationId("/me?tab=friends", id)).toBe(`/me?tab=friends&nid=${id}`);
    expect(withNotificationId("/road#help-nearby", id)).toBe(`/road?nid=${id}#help-nearby`);
    expect(withNotificationId("/x?a=1#h", id)).toBe(`/x?a=1&nid=${id}#h`);
  });
  it("matches the service worker's copy", async () => {
    const fs = await import("node:fs");
    const src = fs.readFileSync("public/sw-push.js", "utf8");
    const body = src.slice(src.indexOf("function withNotificationId"));
    const swCopy = new Function(`${body}; return withNotificationId;`)() as (u: string, i: string) => string;
    for (const u of ["/n", "/me?tab=friends", "/road#help-nearby", "/x?a=1#h"]) {
      expect(swCopy(u, id)).toBe(withNotificationId(u, id));
    }
  });
});

describe("notificationTitle", () => {
  it("drops trailing exclamation marks", () => {
    expect(notificationTitle("New friend request!")).toBe("New friend request");
    expect(notificationTitle("Wow!! ")).toBe("Wow");
    expect(notificationTitle("Arjun replied")).toBe("Arjun replied");
    expect(notificationTitle(null)).toBe("");
  });
});
