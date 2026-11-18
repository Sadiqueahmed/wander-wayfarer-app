import { describe, expect, it } from "vitest";
import { convoyCount, convoysByFestival, dateTile, festivalRange, goingFaces, inDays, myConvoys, myRsvp } from "@/lib/community/home";

describe("dateTile", () => {
  it("reads a plain date as that day", () => {
    expect(dateTile("2026-12-01")).toEqual({ month: "Dec", day: "1" });
    expect(dateTile("2026-11-27")).toEqual({ month: "Nov", day: "27" });
  });

  it("reads a timestamp in the local zone", () => {
    const d = new Date(2026, 10, 29, 6, 0);
    expect(dateTile(d.toISOString())).toEqual({ month: "Nov", day: "29" });
  });

  it("is blank for nonsense", () => {
    expect(dateTile("soon")).toEqual({ month: "", day: "" });
  });
});

describe("convoysByFestival", () => {
  it("counts convoys per festival and skips ones without", () => {
    const m = convoysByFestival([{ festival_id: "a" }, { festival_id: "b" }, { festival_id: "a" }, { festival_id: null }]);
    expect(m.get("a")).toBe(2);
    expect(m.get("b")).toBe(1);
    expect(m.size).toBe(2);
  });

  it("labels the count", () => {
    expect(convoyCount(1)).toBe("1 convoy");
    expect(convoyCount(3)).toBe("3 convoys");
  });
});

describe("inDays", () => {
  const now = new Date(2026, 10, 17, 22, 0);
  it("counts calendar days, not 24-hour blocks", () => {
    expect(inDays(new Date(2026, 10, 17, 23, 0).toISOString(), now)).toBe("today");
    expect(inDays(new Date(2026, 10, 18, 6, 0).toISOString(), now)).toBe("tomorrow");
    expect(inDays(new Date(2026, 10, 29, 6, 0).toISOString(), now)).toBe("in 12 days");
    expect(inDays("2026-12-01", now)).toBe("in 14 days");
  });
  it("is null once past or unreadable", () => {
    expect(inDays(new Date(2026, 10, 16).toISOString(), now)).toBeNull();
    expect(inDays("soon", now)).toBeNull();
  });
});

describe("festivalRange", () => {
  it("shortens one month, spans two, and handles one day", () => {
    expect(festivalRange("2026-12-01", "2026-12-10")).toBe("1–10 Dec");
    expect(festivalRange("2026-11-28", "2026-12-02")).toBe("28 Nov – 2 Dec");
    expect(festivalRange("2026-11-21", "2026-11-21")).toBe("21 Nov");
  });
});

describe("myRsvp", () => {
  const rsvps = [{ user_id: "a", status: "going" }, { user_id: "b", status: "interested" }, { user_id: "c", status: "maybe" }];
  it("finds this rider's answer", () => {
    expect(myRsvp(rsvps, "a")).toBe("going");
    expect(myRsvp(rsvps, "b")).toBe("interested");
    expect(myRsvp(rsvps, "c")).toBeNull();
    expect(myRsvp(rsvps, null)).toBeNull();
    expect(myRsvp(null, "a")).toBeNull();
  });
});

describe("goingFaces", () => {
  const r = (user_id: string, status = "going") => ({ user_id, status, profile: null });

  it("shows going riders only, you first, at most three", () => {
    const rsvps = [r("a"), r("b", "interested"), r("c"), r("me"), r("d"), r("e")];
    expect(goingFaces(rsvps, "me").map((x) => x.user_id)).toEqual(["me", "a", "c"]);
  });

  it("keeps the order when you aren't going or are signed out", () => {
    expect(goingFaces([r("a"), r("me", "interested"), r("b")], "me").map((x) => x.user_id)).toEqual(["a", "b"]);
    expect(goingFaces([r("a"), r("b")], null).map((x) => x.user_id)).toEqual(["a", "b"]);
  });

  it("is empty with nobody going", () => {
    expect(goingFaces([], "me")).toEqual([]);
    expect(goingFaces(undefined, "me")).toEqual([]);
  });
});

describe("myConvoys", () => {
  const me = "u-me";
  const convoys = [
    { id: "started", creator_id: me, rsvps: [] },
    { id: "going", creator_id: "u-2", rsvps: [{ user_id: me, status: "going" }] },
    { id: "interested", creator_id: "u-2", rsvps: [{ user_id: me, status: "interested" }] },
    { id: "declined", creator_id: "u-2", rsvps: [{ user_id: me, status: "not_going" }] },
    { id: "others", creator_id: "u-2", rsvps: [{ user_id: "u-3", status: "going" }] },
    { id: "no-rsvps", creator_id: "u-2", rsvps: null },
  ];

  it("keeps the ones I started or answered going or interested", () => {
    expect(myConvoys(convoys, me).map((c) => c.id)).toEqual(["started", "going", "interested"]);
  });

  it("is empty when signed out", () => {
    expect(myConvoys(convoys, null)).toEqual([]);
  });
});
