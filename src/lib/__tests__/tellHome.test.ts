import { describe, expect, it } from "vitest";
import { groupAlerts, riderStates, type LivePosition } from "@/lib/liveRide";
import { WATCH_TOKEN_RE, homeSmsBody, homeSmsHref, parseWatch, reachedText, watchLink, watchStatus, type WatchData } from "@/lib/tellHome";

const NOW = Date.parse("2026-11-10T06:30:00Z"); // 12:00 IST
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();
const riding = (posMin: number | null, checkinMin: number | null = null): WatchData => ({
  name: "Asha",
  label: "Mum",
  riding: true,
  ride: { title: "Tezpur to Tawang", route: [], started_at: ago(300) },
  position: posMin === null ? null : { lat: 27.5, lng: 92.1, recorded_at: ago(posMin), moved_at: ago(posMin) },
  checkins: checkinMin === null ? [] : [{ text: "Reached Bomdila", lat: null, lng: null, at: ago(checkinMin) }],
});

describe("watch page status", () => {
  it("says plainly when they're not riding, or haven't sent a location yet", () => {
    expect(watchStatus({ name: "Asha", label: "Mum", riding: false }, NOW)).toMatchObject({ level: "not_riding", headline: "Asha isn't on a live ride right now" });
    expect(watchStatus(riding(null), NOW).level).toBe("waiting");
  });

  it("goes from fresh to quiet to long quiet to worry, explaining before alarming", () => {
    expect(watchStatus(riding(0.5), NOW)).toMatchObject({ level: "fresh", headline: "Asha was here just now", detail: null });
    expect(watchStatus(riding(6), NOW).headline).toBe("Asha was here 6 min ago");
    expect(watchStatus(riding(40), NOW)).toMatchObject({ level: "quiet", headline: "Last update from Asha 40 min ago" });
    const long = watchStatus(riding(4 * 60), NOW);
    expect(long.level).toBe("long_quiet");
    expect(long.detail).toMatch(/common in the hills/);
    expect(long.detail).not.toMatch(/112/);
    const worry = watchStatus(riding(9 * 60), NOW);
    expect(worry).toMatchObject({ level: "worry", headline: "No update from Asha for 9 h" });
    expect(worry.detail).toMatch(/may simply have no signal/);
    expect(worry.detail).toMatch(/112/);
  });

  it("counts a newer check-in as news from them", () => {
    expect(watchStatus(riding(5 * 60, 10), NOW).level).toBe("fresh");
    expect(watchStatus(riding(null, 20), NOW).level).toBe("quiet");
  });
});

describe("watch data", () => {
  it("parses defensively and drops bad points", () => {
    expect(parseWatch(null)).toBeNull();
    expect(parseWatch({ riding: true })).toBeNull();
    const w = parseWatch({
      name: "Asha",
      label: "Mum",
      riding: true,
      ride: { title: "T", route: [{ lat: 1, lng: 2 }, { lat: "x" }], started_at: "2026-11-10T00:00:00Z" },
      position: { lat: 27, lng: 92, recorded_at: "2026-11-10T00:00:00Z" },
      checkins: [{ text: "ok", at: "2026-11-10T00:00:00Z" }, { nope: 1 }],
    });
    expect(w?.ride?.route).toEqual([{ lat: 1, lng: 2 }]);
    expect(w?.position?.moved_at).toBe("2026-11-10T00:00:00Z");
    expect(w?.checkins).toHaveLength(1);
    expect(parseWatch({ name: "A", riding: true, position: { lat: "x" } })?.position).toBeNull();
  });

  it("builds links and checks tokens", () => {
    expect(WATCH_TOKEN_RE.test("a".repeat(40))).toBe(true);
    expect(WATCH_TOKEN_RE.test("A".repeat(40))).toBe(false);
    expect(watchLink("ab", "https://x.app")).toBe("https://x.app/watch/ab");
    expect(reachedText("Bomdila")).toBe("Reached Bomdila");
  });

  it("texts home a map link with the time in IST", () => {
    expect(homeSmsBody(27.123456, 92.654321, new Date(NOW))).toBe(
      "I'm here at 12:00 pm: https://maps.google.com/?q=27.12346,92.65432 (sent from Ridgeloom)",
    );
    expect(homeSmsHref(27, 92, new Date(NOW))).toMatch(/^sms:\?&body=I'm%20here/);
  });
});

describe("SOS in the group", () => {
  const ROUTE = Array.from({ length: 20 }, (_, i) => ({ lat: 26.6 + i * 0.01, lng: 92.8 }));
  const pos = (user_id: string, lat: number): LivePosition => ({ user_id, lat, lng: 92.8, accuracy_m: 5, recorded_at: ago(0), moved_at: ago(0) });
  it("puts a member's SOS above everything, but not your own", () => {
    const states = riderStates({
      members: [{ userId: "me", name: "Asha" }, { userId: "b", name: "Bikram" }],
      positions: [pos("me", 26.75), pos("b", 26.62)],
      route: ROUTE,
      me: "me",
      ownerId: "me",
      sweepId: null,
      sosIds: new Set(["b", "me"]),
      now: NOW,
    });
    expect(states.find((s) => s.userId === "b")!.sos).toBe(true);
    const alerts = groupAlerts(states);
    expect(alerts[0]).toMatchObject({ tone: "danger", text: "Bikram sent an SOS" });
    expect(alerts.some((a) => a.text.startsWith("Asha"))).toBe(false);
  });
});
