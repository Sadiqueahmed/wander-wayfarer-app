import { describe, expect, it } from "vitest";
import {
  addToLog,
  arrivalPlace,
  arrivalTarget,
  arrivedMessage,
  arrivedSmsHref,
  isNear,
  overdueMin,
  readLog,
  readSummary,
  summaryFacts,
  summaryHeadline,
  writeLog,
  writeSummary,
  type RideLog,
  type RideSummary,
} from "@/lib/safeArrival";
import { expectedLine, parseWatch, watchStatus, type WatchData } from "@/lib/tellHome";

const NOW = Date.parse("2026-12-19T12:30:00Z"); // 6:00 pm IST
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();
const SHILLONG = { name: "Shillong", lat: 25.5788, lng: 91.8933 };

const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe("arrivalTarget / place", () => {
  it("uses the destination, else the last stop", () => {
    expect(arrivalTarget({ destination: SHILLONG, stops: [] })).toEqual(SHILLONG);
    expect(arrivalTarget({ destination: null, stops: [{ name: "A", lat: 1, lng: 1 }, SHILLONG] })).toEqual(SHILLONG);
    expect(arrivalTarget({ destination: null, stops: [] })).toBeNull();
  });

  it("is near within 1 km, names the place within 3 km", () => {
    const at = { lat: 25.5788, lng: 91.9 }; // ~0.7 km
    const town = { lat: 25.6, lng: 91.89 }; // ~2.4 km
    expect(isNear(at, SHILLONG)).toBe(true);
    expect(isNear(town, SHILLONG)).toBe(false);
    expect(arrivalPlace(town, SHILLONG)).toBe("Shillong");
    expect(arrivalPlace({ lat: 26.14, lng: 91.73 }, SHILLONG)).toBeNull(); // Guwahati
    expect(arrivalPlace(null, SHILLONG)).toBeNull();
  });
});

describe("ride log", () => {
  const fix = (lat: number, lng: number, sec: number, accuracy = 10) => ({ lat, lng, t: NOW + sec * 1000, accuracy });
  const start: RideLog = { rideId: "r", km: 0, last: null, checkins: 0 };

  it("adds real steps and skips wobble, rough GPS and jumps", () => {
    let log = addToLog(start, fix(26.0, 91.0, 0));
    expect(log.km).toBe(0);
    log = addToLog(log, fix(26.01, 91.0, 60)); // 1.1 km in a minute (67 km/h)
    expect(log.km).toBeCloseTo(1.11, 1);
    const same = addToLog(log, fix(26.0101, 91.0, 70)); // 11 m: wobble
    expect(same).toBe(log);
    expect(addToLog(log, fix(26.2, 91.0, 80, 200))).toBe(log); // 200 m accuracy
    const jumped = addToLog(log, fix(26.5, 91.0, 90)); // 54 km in 30 s
    expect(jumped.km).toBe(log.km);
    expect(jumped.last?.lat).toBe(26.5);
  });

  it("is kept per ride", () => {
    const store = memStore();
    writeLog({ rideId: "a", km: 12, last: { lat: 1, lng: 1, t: 1 }, checkins: 2 }, store);
    expect(readLog("a", store).km).toBe(12);
    expect(readLog("b", store)).toEqual({ rideId: "b", km: 0, last: null, checkins: 0 });
  });
});

describe("summary", () => {
  const s: RideSummary = { rideId: "r", title: "Riding to Shillong", arrived: true, place: "Shillong", startedAt: ago(320), endedAt: ago(0), km: 212.4, checkins: 3 };

  it("says what the ride was", () => {
    expect(summaryHeadline(s)).toBe("Arrived safe at Shillong");
    expect(summaryHeadline({ ...s, place: null })).toBe("Arrived safe");
    expect(summaryHeadline({ ...s, arrived: false })).toBe("Ride ended");
    expect(summaryFacts(s)).toEqual(["5h 20m riding", "212 km", "3 check-ins"]);
    expect(summaryFacts({ ...s, km: null, checkins: 1 })).toEqual(["5h 20m riding", "1 check-in"]);
    expect(summaryFacts({ ...s, km: 0.2, checkins: 0, startedAt: ago(0) })).toEqual([]);
  });

  it("makes the text home", () => {
    expect(arrivedMessage(s)).toBe("Arrived safe at Shillong after 5h 20m, 212 km. (Ridgeloom)");
    expect(arrivedMessage({ ...s, place: null, km: null })).toBe("I've arrived safe after 5h 20m. (Ridgeloom)");
    expect(arrivedSmsHref(s)).toMatch(/^sms:\?&body=Arrived%20safe/);
  });

  it("keeps for 12 hours", () => {
    const store = memStore();
    writeSummary(s, store);
    expect(readSummary(NOW, store)?.place).toBe("Shillong");
    expect(readSummary(NOW + 13 * 3_600_000, store)).toBeNull();
    writeSummary(null, store);
    expect(readSummary(NOW, store)).toBeNull();
  });
});

describe("arrive by", () => {
  it("is late only after 30 minutes", () => {
    expect(overdueMin(null, NOW)).toBeNull();
    expect(overdueMin(ago(20), NOW)).toBeNull();
    expect(overdueMin(ago(45), NOW)).toBeCloseTo(45);
    expect(overdueMin("nonsense", NOW)).toBeNull();
  });
});

describe("watch page", () => {
  const riding: WatchData = {
    name: "Asha",
    label: "Mum",
    riding: true,
    ride: { title: "Riding to Shillong", route: [], started_at: ago(200), destination: "Shillong", expected_at: ago(-60) },
    position: { lat: 25.5, lng: 91.8, recorded_at: ago(2), moved_at: ago(2) },
    checkins: [],
  };

  it("parses arrival and arrive-by, and ignores junk", () => {
    const w = parseWatch({ name: "Asha", label: "Mum", riding: false, arrived: { at: ago(10), place: "Shillong", title: "Riding to Shillong" } });
    expect(w?.arrived).toEqual({ at: ago(10), place: "Shillong", title: "Riding to Shillong" });
    expect(parseWatch({ name: "Asha", riding: false, arrived: { at: "soon" } })?.arrived).toBeNull();
    const r = parseWatch({ name: "Asha", riding: true, ride: { title: "x", route: [], started_at: ago(1), destination: "", expected_at: "x" } });
    expect(r?.ride?.destination).toBeNull();
    expect(r?.ride?.expected_at).toBeNull();
    // An older server sends neither: still fine.
    expect(parseWatch({ name: "Asha", riding: true, ride: { title: "x", route: [], started_at: ago(1) } })?.ride?.expected_at).toBeNull();
  });

  it("says arrived safe, calmly, before anything else", () => {
    const st = watchStatus({ name: "Asha", label: "Mum", riding: false, arrived: { at: ago(10), place: "Shillong", title: "Riding to Shillong" } }, NOW);
    expect(st.level).toBe("arrived");
    expect(st.headline).toBe("Asha arrived safe at Shillong");
    expect(st.detail).toContain("10 min ago");
    expect(watchStatus({ name: "Asha", label: "", riding: false, arrived: { at: ago(0), place: null, title: "My ride" } }, NOW).headline).toBe("Asha arrived safe");
  });

  it("shows expected by, and late without alarm", () => {
    expect(expectedLine(riding, NOW)?.text).toMatch(/^Expected in Shillong by \d{1,2}:\d{2} (am|pm)\.$/i);
    const late = expectedLine({ ...riding, ride: { ...riding.ride!, expected_at: ago(45) } }, NOW)!;
    expect(late.late).toBe(true);
    expect(late.text).toMatch(/^Asha planned to be in Shillong by \d{1,2}:\d{2} (am|pm)\. Running late is common/i);
    // Late alone doesn't change the level: a fresh position is still "fresh".
    expect(watchStatus({ ...riding, ride: { ...riding.ride!, expected_at: ago(45) } }, NOW).level).toBe("fresh");
    expect(expectedLine({ ...riding, ride: { ...riding.ride!, expected_at: null } }, NOW)).toBeNull();
    expect(expectedLine({ ...riding, riding: false }, NOW)).toBeNull();
  });
});
