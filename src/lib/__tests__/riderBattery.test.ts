import { afterEach, describe, expect, it } from "vitest";
import {
  batteryNote,
  groupAlerts,
  isLowBattery,
  riderStates,
  signalNote,
  type LivePosition,
} from "@/lib/liveRide";
import { parseWatch, watchBatteryLine, type WatchData } from "@/lib/tellHome";
import { getPower, resetPower, setPower } from "@/lib/native/phonePower";
import { rideCard } from "@/lib/rideCard";

// RR5a: each rider's battery, and a patchy-signal hint.

const ROUTE = Array.from({ length: 51 }, (_, i) => ({ lat: 26.6 + i * 0.01, lng: 92.8 }));
const NOW = Date.parse("2026-12-21T12:00:00Z");
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();
const pos = (user_id: string, extra: Partial<LivePosition> = {}, ageMin = 0): LivePosition => ({
  user_id,
  lat: 26.7,
  lng: 92.8,
  accuracy_m: 10,
  recorded_at: ago(ageMin),
  moved_at: ago(ageMin),
  ...extra,
});
const states = (positions: LivePosition[]) =>
  riderStates({
    members: [
      { userId: "me", name: "Asha" },
      { userId: "b", name: "Bikram" },
    ],
    positions,
    route: ROUTE,
    me: "me",
    ownerId: "me",
    sweepId: null,
    now: NOW,
  });
const bikram = (positions: LivePosition[]) => states(positions).find((s) => s.userId === "b")!;

describe("battery on the group card", () => {
  it("shows the level, charging, and nothing when the phone doesn't say", () => {
    expect(batteryNote(bikram([pos("b", { battery_pct: 42, charging: false })]))).toEqual({ text: "battery 42%", low: false });
    expect(batteryNote(bikram([pos("b", { battery_pct: 9, charging: true })]))).toEqual({ text: "battery 9%, charging", low: false });
    expect(batteryNote(bikram([pos("b")]))).toBeNull();
    expect(batteryNote(bikram([pos("b", { battery_pct: null })]))).toBeNull();
  });

  it("says 'was' once the rider has gone quiet", () => {
    expect(batteryNote(bikram([pos("b", { battery_pct: 6 }, 20)]))).toEqual({ text: "battery was 6%", low: true });
  });

  it("is low under 15% and not charging", () => {
    expect(isLowBattery(pos("b", { battery_pct: 14 }))).toBe(true);
    expect(isLowBattery(pos("b", { battery_pct: 15 }))).toBe(false);
    expect(isLowBattery(pos("b", { battery_pct: 3, charging: true }))).toBe(false);
    expect(isLowBattery(pos("b", { battery_pct: 250 }))).toBe(false);
  });
});

describe("patchy signal", () => {
  it("is quiet when fresh, 'last seen' from a minute, patchy from 3 min, and left to 'no signal' after", () => {
    expect(signalNote(bikram([pos("b", {}, 0.5)]))).toBeNull();
    expect(signalNote(bikram([pos("b", {}, 2)]))).toBe("last seen 2 min ago");
    expect(signalNote(bikram([pos("b", {}, 4)]))).toBe("patchy signal, seen 4 min ago");
    expect(signalNote(bikram([pos("b", {}, 6)]))).toBeNull();
    expect(signalNote(bikram([]))).toBeNull();
  });
});

describe("battery alerts", () => {
  it("warns the group once about a low battery, not about mine", () => {
    const a = groupAlerts(states([pos("me", { battery_pct: 5 }), pos("b", { battery_pct: 12 })]));
    expect(a).toEqual([{ key: "battery:b", tone: "warning", text: "Bikram's battery is at 12%" }]);
  });

  it("puts the battery into 'no signal' instead of a second alert", () => {
    const a = groupAlerts(states([pos("b", { battery_pct: 4 }, 25)]));
    expect(a).toEqual([{ key: "signal:b", tone: "warning", text: "Bikram: no signal for 25 min, battery was 4%" }]);
    expect(groupAlerts(states([pos("b", { battery_pct: 60 }, 25)]))[0].text).toBe("Bikram: no signal for 25 min");
  });

  it("no alert after 12 hours quiet, even with a low battery", () => {
    expect(groupAlerts(states([pos("b", { battery_pct: 4 }, 13 * 60)]))).toEqual([]);
  });

  it("reaches the live ride card", () => {
    const alerts = groupAlerts(states([pos("b", { battery_pct: 12 })]));
    const card = rideCard({ rideTitle: "Tawang", riders: 2, kmLeft: 100, totalKm: 200, nextStop: null, alerts, fuel: null });
    expect(card.lines).toContain("Bikram's battery is at 12%");
    expect(card.urgent).toBe(false);
  });
});

describe("watch page battery", () => {
  const watch = (battery: unknown, ageMin: number, charging = false): WatchData =>
    parseWatch({
      name: "Asha",
      label: "Ma",
      riding: true,
      ride: { title: "Tawang", route: [], started_at: ago(120) },
      position: { lat: 26.7, lng: 92.8, recorded_at: ago(ageMin), moved_at: ago(ageMin), battery, charging },
      checkins: [],
    })!;

  it("parses it defensively", () => {
    expect(watch(55, 0).position!.battery).toBe(55);
    expect(watch("55", 0).position!.battery).toBeNull();
    expect(watch(140, 0).position!.battery).toBeNull();
    expect(parseWatch({ name: "A", riding: true, position: { lat: 1, lng: 2, recorded_at: ago(0) } })!.position!.battery).toBeNull();
  });

  it("is one calm fact while fresh", () => {
    expect(watchBatteryLine(watch(55, 2), NOW)).toEqual({ low: false, text: "Phone battery 55%." });
    expect(watchBatteryLine(watch(55, 2, true), NOW)!.text).toBe("Phone battery 55%, charging.");
  });

  it("names a flat phone as the likely reason for a silence", () => {
    expect(watchBatteryLine(watch(7, 40), NOW)).toEqual({
      low: true,
      text: "Their phone was at 7% at the last update, so it may simply have run out of battery.",
    });
    expect(watchBatteryLine(watch(70, 40), NOW)!.text).toBe("Their phone was at 70% at the last update.");
  });

  it("says nothing without a reading or a ride", () => {
    expect(watchBatteryLine(watch(null, 2), NOW)).toBeNull();
    expect(watchBatteryLine({ ...watch(50, 2), riding: false }, NOW)).toBeNull();
  });
});

describe("phone power", () => {
  afterEach(resetPower);

  it("keeps the newest good reading and ignores junk", () => {
    expect(getPower()).toEqual({ level: null, charging: false });
    setPower(41.6, true);
    expect(getPower()).toEqual({ level: 42, charging: true });
    setPower(Number.NaN, false);
    setPower(-1, false);
    setPower(null, false);
    expect(getPower()).toEqual({ level: 42, charging: true });
  });
});
