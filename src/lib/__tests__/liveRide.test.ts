import { describe, expect, it } from "vitest";
import {
  GAP_KM,
  JOIN_CODE_RE,
  durationText,
  groupAlerts,
  joinLink,
  lastSeenText,
  liveRideErrorMessage,
  nextRegroup,
  normalizeCode,
  pushAlerts,
  riderStates,
  shouldSend,
  type LivePosition,
} from "@/lib/liveRide";

// A straight road north from Tezpur: ~1.1 km per 0.01°.
const ROUTE = Array.from({ length: 101 }, (_, i) => ({ lat: 26.6 + i * 0.01, lng: 92.8 }));
const NOW = Date.parse("2026-11-09T12:00:00Z");
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();
const pos = (user_id: string, lat: number, ageMin = 0, movedMin = ageMin, lng = 92.8): LivePosition => ({
  user_id,
  lat,
  lng,
  accuracy_m: 10,
  recorded_at: ago(ageMin),
  moved_at: ago(movedMin),
});
const members = [
  { userId: "me", name: "Asha" },
  { userId: "b", name: "Bikram" },
  { userId: "c", name: "Chen" },
  { userId: "d", name: "Dorjee" },
  { userId: "e", name: "Esha" },
];

const states = (positions: LivePosition[], sweepId: string | null = null) =>
  riderStates({ members, positions, route: ROUTE, me: "me", ownerId: "me", sweepId, now: NOW });

describe("rider states", () => {
  it("orders by distance along the route, and measures who's behind the leader", () => {
    const s = states([pos("me", 26.7), pos("b", 26.62), pos("c", 26.75)]);
    expect(s.map((x) => x.userId)).toEqual(["c", "me", "b", "d", "e"]); // no position: last
    expect(s[0].behindKm).toBe(0);
    expect(s[1].behindKm).toBeCloseTo(5.5, 0);
    expect(s[2].behindKm).toBeCloseTo(14.4, 0);
    expect(s[3]).toMatchObject({ status: "waiting", position: null, behindKm: null });
  });

  it("knows riding, stopped and no signal", () => {
    const s = states([pos("me", 26.7), pos("b", 26.69, 1, 12), pos("c", 26.68, 7)]);
    const by = Object.fromEntries(s.map((x) => [x.userId, x]));
    expect(by.me.status).toBe("riding");
    expect(by.b).toMatchObject({ status: "stopped" });
    expect(by.b.stoppedMin).toBeCloseTo(12);
    expect(by.c).toMatchObject({ status: "no_signal" });
  });

  it("flags off-route riders and leaves them out of the gap", () => {
    const s = states([pos("me", 26.7), pos("b", 26.7, 0, 0, 93.0)]); // ~20 km east
    const b = s.find((x) => x.userId === "b")!;
    expect(b).toMatchObject({ offRoute: true, alongKm: null, behindKm: null });
  });

  it("doesn't let an hour-old position lead the group", () => {
    const s = states([pos("me", 26.7), pos("b", 26.9, 45)]);
    expect(s.find((x) => x.userId === "me")!.behindKm).toBe(0);
  });
});

describe("group alerts", () => {
  it("warns about gaps first, then stops and lost signal, never about me", () => {
    const alerts = groupAlerts(states([pos("me", 26.75), pos("b", 26.62), pos("c", 26.74, 1, 15), pos("d", 26.73, 20)]));
    expect(alerts.map((a) => a.text)).toEqual(["Bikram is 14 km behind", "Chen stopped 15 min ago", "Dorjee: no signal for 20 min"]);
    expect(alerts[0].tone).toBe("danger");
  });

  it(`skips the sweep rider's gap (they ride last) and gaps under ${GAP_KM} km`, () => {
    expect(groupAlerts(states([pos("me", 26.75), pos("b", 26.62)], "b"))).toEqual([]);
    expect(groupAlerts(states([pos("me", 26.75), pos("b", 26.72)]))).toEqual([]);
  });

  it("doesn't call a lost-signal rider 'behind', and goes quiet after 12 hours", () => {
    expect(groupAlerts(states([pos("me", 26.75), pos("b", 26.62, 8)])).map((a) => a.key)).toEqual(["signal:b"]);
    expect(groupAlerts(states([pos("me", 26.75), pos("b", 26.62, 13 * 60)]))).toEqual([]);
  });
});

describe("regroup", () => {
  const stops = [
    { name: "Tezpur", lat: 26.6, lng: 92.8 },
    { name: "Balipara", lat: 26.8, lng: 92.8 },
    { name: "Bhalukpong", lat: 27.0, lng: 92.8 },
  ];
  it("finds the next regroup point ahead", () => {
    const next = nextRegroup(stops, [0, 1, 2], ROUTE, 5);
    expect(next?.stop.name).toBe("Balipara");
    expect(next?.km).toBeCloseTo(17.1, 0);
    expect(nextRegroup(stops, [0, 2], ROUTE, 30)?.stop.name).toBe("Bhalukpong");
    expect(nextRegroup(stops, [0], ROUTE, 30)).toBeNull();
    expect(nextRegroup(stops, [1], ROUTE, null)).toBeNull();
  });
});

describe("sending and codes", () => {
  it("sends every 30 s or after 200 m", () => {
    const last = { at: 0, lat: 26.6, lng: 92.8 };
    expect(shouldSend(null, { lat: 26.6, lng: 92.8 }, 0)).toBe(true);
    expect(shouldSend(last, { lat: 26.6005, lng: 92.8 }, 10_000)).toBe(false); // 55 m, 10 s
    expect(shouldSend(last, { lat: 26.6005, lng: 92.8 }, 30_000)).toBe(true);
    expect(shouldSend(last, { lat: 26.603, lng: 92.8 }, 5_000)).toBe(true); // 330 m
  });

  it("cleans and checks join codes", () => {
    expect(normalizeCode(" k7m-pq2 ")).toBe("K7MPQ2");
    expect(JOIN_CODE_RE.test("K7MPQ2")).toBe(true);
    expect(JOIN_CODE_RE.test("K7MPQ0")).toBe(false); // 0 isn't used
    expect(joinLink("K7MPQ2", "https://tripweave.netlify.app")).toBe("https://tripweave.netlify.app/ride/join/K7MPQ2");
  });

  it("words times and errors for riders", () => {
    expect(durationText(4.2)).toBe("4 min");
    expect(durationText(70)).toBe("1 h 10 min");
    expect(lastSeenText(null)).toBe("Not sharing yet");
    expect(lastSeenText(0.5)).toBe("Just now");
    expect(lastSeenText(6)).toBe("Last seen 6 min ago");
    expect(liveRideErrorMessage({ code: "22023", message: "This ride is full" })).toBe("This ride is full");
    expect(liveRideErrorMessage(new TypeError("Failed to fetch"))).toMatch(/signal/);
  });
});

describe("push alerts (P11.3)", () => {
  it("pushes gaps at once, but stops and lost signal only after longer than the in-app list", () => {
    // In-app: stopped at 10 min, no signal at 5 min. Push: 15 and 20.
    const early = pushAlerts(states([pos("me", 26.75), pos("c", 26.74, 1, 12), pos("d", 26.73, 8)]));
    expect(early).toEqual([]);
    const late = pushAlerts(states([pos("me", 26.75), pos("b", 26.62), pos("c", 26.74, 1, 16), pos("d", 26.73, 25)]));
    expect(late.map((a) => a.key).sort()).toEqual(["gap:b", "no_signal:d", "stopped:c"]);
    const gap = late.find((a) => a.kind === "gap")!;
    expect(gap.subject).toBe("b");
    expect(gap.km).toBeCloseTo(14.4, 0);
  });

  it("never reports me, the sweep rider's gap, or hours-old silence", () => {
    expect(pushAlerts(states([pos("me", 26.62), pos("b", 26.75)]))).toEqual([]);
    expect(pushAlerts(states([pos("me", 26.75), pos("b", 26.62)], "b"))).toEqual([]);
    expect(pushAlerts(states([pos("me", 26.75), pos("b", 26.62, 13 * 60)]))).toEqual([]);
  });

  describe("regroup", () => {
    const stops = [
      { name: "Tezpur", lat: 26.6, lng: 92.8 },
      { name: "Balipara", lat: 26.7, lng: 92.8 },
      { name: "Bhalukpong", lat: 26.9, lng: 92.8 },
    ];
    const regroup = { stops, regroupIdx: [0, 1, 2], route: ROUTE };

    it("reports the regroup point I've reached", () => {
      const a = pushAlerts(states([pos("me", 26.702)]), regroup);
      expect(a).toEqual([{ key: "regroup:1", kind: "regroup", subject: "1" }]);
    });

    it("not the start, and not a point I'm still riding towards", () => {
      expect(pushAlerts(states([pos("me", 26.6)]), regroup)).toEqual([]);
      expect(pushAlerts(states([pos("me", 26.68)]), regroup)).toEqual([]);
    });

    it("not when my own position is stale", () => {
      expect(pushAlerts(states([pos("me", 26.7, 8)]), regroup)).toEqual([]);
    });
  });
});
