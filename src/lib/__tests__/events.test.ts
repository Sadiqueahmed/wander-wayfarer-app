import { describe, expect, it } from "vitest";
import { activeEvents, daysBetween, eventLifecycle, formatEventDates, festivalWhen, todayIST } from "@/lib/events/lifecycle";
import type { NortheastEvent } from "@/types/event";

describe("todayIST", () => {
  it("rolls over at IST midnight, not UTC midnight", () => {
    // 19:00 UTC = 00:30 IST the next day.
    expect(todayIST(new Date("2026-12-01T19:00:00Z"))).toBe("2026-12-02");
    expect(todayIST(new Date("2026-12-01T18:00:00Z"))).toBe("2026-12-01");
  });
});

describe("daysBetween", () => {
  it("counts whole days", () => {
    expect(daysBetween("2026-12-01", "2026-12-10")).toBe(9);
    expect(daysBetween("2026-12-10", "2026-12-01")).toBe(-9);
  });
});

const ev = (id: string, start_date: string, end_date: string, is_published = true) =>
  ({ id, start_date, end_date, is_published }) as unknown as NortheastEvent;

describe("eventLifecycle / activeEvents", () => {
  const now = new Date("2026-12-05T06:00:00Z");
  it("classifies upcoming, live and concluded", () => {
    expect(eventLifecycle(ev("a", "2026-12-06", "2026-12-08"), now)).toBe("upcoming");
    expect(eventLifecycle(ev("b", "2026-12-01", "2026-12-10"), now)).toBe("live_now");
    expect(eventLifecycle(ev("c", "2026-11-01", "2026-12-04"), now)).toBe("concluded");
  });
  it("lists live first, then soonest upcoming, excluding concluded and unpublished", () => {
    const list = activeEvents(
      [
        ev("later", "2027-01-10", "2027-01-12"),
        ev("soon", "2026-12-20", "2026-12-21"),
        ev("live", "2026-12-01", "2026-12-10"),
        ev("past", "2026-11-01", "2026-11-03"),
        ev("draft", "2026-12-06", "2026-12-07", false),
      ],
      now,
    );
    expect(list.map((e) => e.id)).toEqual(["live", "soon", "later"]);
  });
});

describe("formatEventDates", () => {
  it("formats single days, same-month and cross-month ranges", () => {
    expect(formatEventDates(ev("a", "2027-02-26", "2027-02-26"))).toBe("Feb 26, 2027");
    expect(formatEventDates(ev("b", "2026-12-01", "2026-12-10"))).toBe("Dec 1–10, 2026");
    expect(formatEventDates(ev("c", "2026-11-30", "2026-12-02"))).toBe("Nov 30 – Dec 2, 2026");
    expect(formatEventDates(ev("d", "2026-12-30", "2027-01-01"))).toBe("Dec 30, 2026 – Jan 1, 2027");
  });
});

describe("festivalWhen", () => {
  // 2026-11-07 10:00 IST
  const now = new Date("2026-11-07T04:30:00Z");
  const e = (start_date: string, end_date: string) => ({ start_date, end_date });

  it("says when a festival is live", () => {
    expect(festivalWhen(e("2026-11-05", "2026-11-09"), now)).toBe("Happening now");
  });
  it("counts days to the start", () => {
    expect(festivalWhen(e("2026-11-08", "2026-11-10"), now)).toBe("Starts tomorrow");
    expect(festivalWhen(e("2026-12-01", "2026-12-10"), now)).toBe("In 24 days");
  });
});
