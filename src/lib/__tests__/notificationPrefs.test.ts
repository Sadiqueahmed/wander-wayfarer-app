import { describe, expect, it } from "vitest";
import {
  DEFAULT_PREFS,
  decidePush,
  groupedBody,
  groupKey,
  inQuietHours,
  indiaMinutes,
  prefGroup,
} from "../../../supabase/functions/_shared/notificationPrefs";

/** A UTC Date for a time of day in India (UTC+5:30). */
const ist = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 20, h, m) - 330 * 60_000);

describe("prefGroup", () => {
  it("puts each bell type under its switch", () => {
    expect(prefGroup("comment")).toBe("community");
    expect(prefGroup("friend-request")).toBe("community");
    expect(prefGroup("convoy-live")).toBe("rides");
    expect(prefGroup("enquiry")).toBe("listings");
    expect(prefGroup("ride-idea")).toBe("ride_ideas");
  });
  it("never lets a switch silence moderation or an unknown type", () => {
    expect(prefGroup("report-actioned")).toBe("safety");
    expect(prefGroup("something-new")).toBe("safety");
    expect(prefGroup("convoy-reminder")).toBe("rides");
  });
});

describe("quiet hours", () => {
  it("reads the clock in India time", () => {
    expect(indiaMinutes(ist(22, 15))).toBe(22 * 60 + 15);
    expect(indiaMinutes(ist(0, 5))).toBe(5);
  });
  it("handles a window across midnight", () => {
    const q = { quiet_start: 22 * 60, quiet_end: 7 * 60 };
    expect(inQuietHours(q, ist(23))).toBe(true);
    expect(inQuietHours(q, ist(3))).toBe(true);
    expect(inQuietHours(q, ist(7))).toBe(false);
    expect(inQuietHours(q, ist(12))).toBe(false);
  });
  it("handles a daytime window, and none set", () => {
    expect(inQuietHours({ quiet_start: 13 * 60, quiet_end: 15 * 60 }, ist(14))).toBe(true);
    expect(inQuietHours({ quiet_start: 13 * 60, quiet_end: 15 * 60 }, ist(16))).toBe(false);
    expect(inQuietHours({ quiet_start: null, quiet_end: null }, ist(23))).toBe(false);
  });
});

describe("decidePush", () => {
  it("no row means everything on, on its own channel", () => {
    expect(decidePush("comment", null, ist(12))).toEqual({ send: true, quiet: false, channel: "community" });
  });
  it("a switched-off group isn't pushed", () => {
    expect(decidePush("comment", { ...DEFAULT_PREFS, community: false }, ist(12)).send).toBe(false);
    expect(decidePush("convoy-live", { ...DEFAULT_PREFS, community: false }, ist(12)).send).toBe(true);
  });
  it("quiet hours make it silent, but not safety", () => {
    const night = { ...DEFAULT_PREFS, quiet_start: 22 * 60, quiet_end: 7 * 60 };
    expect(decidePush("comment", night, ist(23))).toEqual({ send: true, quiet: true, channel: "quiet" });
    expect(decidePush("report-actioned", night, ist(23))).toEqual({ send: true, quiet: false, channel: "updates" });
  });
});

describe("grouping", () => {
  it("keys on the type and what it's about", () => {
    expect(groupKey({ type: "comment", post_id: "p1", link: null })).toBe("comment:p1");
    expect(groupKey({ type: "club-event", post_id: null, link: "/community/c1" })).toBe("club-event:/community/c1");
    expect(groupKey({ type: "friend-request", post_id: null, link: null })).toBeNull();
  });
  it("adds a count to the body", () => {
    expect(groupedBody("See you at Sela", 1)).toBe("See you at Sela");
    expect(groupedBody("See you at Sela", 4)).toBe("See you at Sela · +3 more");
    expect(groupedBody("", 2)).toBe("+1 more");
  });
});

describe("messages (N3b)", () => {
  it("chat messages answer to their own switch and channel", () => {
    expect(prefGroup("message")).toBe("messages");
    expect(decidePush("message", null, ist(12))).toEqual({ send: true, quiet: false, channel: "messages" });
    expect(decidePush("message", { ...DEFAULT_PREFS, messages: false }, ist(12)).send).toBe(false);
    expect(decidePush("message", { ...DEFAULT_PREFS, community: false }, ist(12)).send).toBe(true);
  });

  it("a row from before the messages column counts as on", () => {
    const old = { ...DEFAULT_PREFS, messages: undefined } as unknown as typeof DEFAULT_PREFS;
    expect(decidePush("message", old, ist(12)).send).toBe(true);
  });

  it("quiet hours make messages silent", () => {
    const night = { ...DEFAULT_PREFS, quiet_start: 22 * 60, quiet_end: 7 * 60 };
    expect(decidePush("message", night, ist(23))).toEqual({ send: true, quiet: true, channel: "quiet" });
  });
});

