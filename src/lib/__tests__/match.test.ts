import { describe, expect, it } from "vitest";
import {
  EMPTY_WINDOW,
  daysBetween,
  formatRange,
  joinStates,
  matchReasons,
  modeLabel,
  ridersOnRouteLine,
  sayHiMessage,
  toDraft,
  windowDraftError,
  windowErrorMessage,
  type WindowDraft,
} from "@/lib/community/match";

const TODAY = "2026-11-09";
const draft = (over: Partial<WindowDraft>): WindowDraft => ({ ...EMPTY_WINDOW, states: ["Meghalaya"], start: "2026-12-12", end: "2026-12-15", ...over });

describe("windowDraftError", () => {
  it("accepts a good window", () => {
    expect(windowDraftError(draft({}), TODAY)).toBeNull();
  });
  it("needs 1 to 3 states", () => {
    expect(windowDraftError(draft({ states: [] }), TODAY)).toBe("Pick at least one state.");
    expect(windowDraftError(draft({ states: ["Assam", "Sikkim", "Tripura", "Mizoram"] }), TODAY)).toMatch(/up to 3/);
  });
  it("checks dates like the database", () => {
    expect(windowDraftError(draft({ start: "" }), TODAY)).toBe("Add your dates.");
    expect(windowDraftError(draft({ start: "2026-12-15", end: "2026-12-12" }), TODAY)).toMatch(/before the start/);
    expect(windowDraftError(draft({ start: "2026-11-01", end: "2026-11-08" }), TODAY)).toMatch(/already passed/);
    expect(windowDraftError(draft({ start: "2026-11-01", end: "2026-11-09" }), TODAY)).toBeNull(); // ends today: still on
    expect(windowDraftError(draft({ start: "2027-11-10", end: "2027-11-12" }), TODAY)).toMatch(/next year/);
    expect(windowDraftError(draft({ start: "2026-12-01", end: "2027-01-30" }), TODAY)).toBeNull(); // 60-day gap
    expect(windowDraftError(draft({ start: "2026-12-01", end: "2027-01-31" }), TODAY)).toMatch(/60 days/);
  });
  it("caps the note", () => {
    expect(windowDraftError(draft({ note: "x".repeat(201) }), TODAY)).toMatch(/200/);
  });
});

describe("dates", () => {
  it("daysBetween", () => {
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  });
  it("formatRange", () => {
    expect(formatRange("2026-12-12", "2026-12-12", 2026)).toBe("12 Dec");
    expect(formatRange("2026-12-12", "2026-12-15", 2026)).toBe("12–15 Dec");
    expect(formatRange("2026-11-28", "2026-12-03", 2026)).toBe("28 Nov – 3 Dec");
    expect(formatRange("2026-12-28", "2027-01-03", 2026)).toBe("28 Dec 2026 – 3 Jan 2027");
    expect(formatRange("2027-02-01", "2027-02-04", 2026)).toBe("1–4 Feb 2027");
  });
});

describe("labels", () => {
  it("joins states with short names", () => {
    expect(joinStates(["Meghalaya"])).toBe("Meghalaya");
    expect(joinStates(["Assam", "Arunachal Pradesh"])).toBe("Assam and Arunachal");
    expect(joinStates(["Assam", "Meghalaya", "Sikkim"])).toBe("Assam, Meghalaya and Sikkim");
  });
  it("modes", () => {
    expect(modeLabel("motorbike")).toBe("Motorbike");
    expect(modeLabel("??")).toBe("Open to anything");
  });
  it("toDraft keeps known modes only", () => {
    expect(toDraft({ id: "w", states: ["Assam"], start_date: "2026-12-01", end_date: "2026-12-02", travel_mode: "jet", note: null }).mode).toBe("any");
  });
});

describe("matchReasons", () => {
  const m = {
    shared_states: ["Meghalaya"],
    overlap_start: "2026-12-12",
    overlap_end: "2026-12-15",
    overlap_days: 4,
    shared_interests: ["Camping", "Photography", "Wildlife", "Waterfall Hunting"],
    travel_mode: "motorbike",
  };
  it("places, dates, interests, same mode", () => {
    expect(matchReasons(m, "motorbike", 2026)).toEqual([
      "Both in Meghalaya",
      "4 days together · 12–15 Dec",
      "Both into Camping, Photography, Wildlife +1",
      "Both on a motorbike",
    ]);
  });
  it("skips empty interests and 'any' mode; one day", () => {
    expect(matchReasons({ ...m, overlap_days: 1, overlap_end: "2026-12-12", shared_interests: [] }, "any", 2026)).toEqual([
      "Both in Meghalaya",
      "1 day together · 12 Dec",
    ]);
  });
  it("say-hi note", () => {
    expect(sayHiMessage(m, 2026)).toBe("Hi! Explorer Match says we're both in Meghalaya around 12–15 Dec. Want to connect?");
  });
});

describe("windowErrorMessage", () => {
  it("passes our own database messages through", () => {
    expect(windowErrorMessage({ code: "P0001", message: "You can have 3 upcoming travel windows. Remove one first." })).toMatch(/3 upcoming/);
  });
  it("maps constraint errors", () => {
    expect(windowErrorMessage({ code: "23514", message: 'violates check constraint "travel_windows_states_check"' })).toMatch(/Northeast states/);
    expect(windowErrorMessage({ code: "23514", message: 'violates check constraint "travel_windows_dates_check"' })).toMatch(/60 days/);
    expect(windowErrorMessage({ code: "42501" })).toMatch(/Sign in/);
    expect(windowErrorMessage(new Error("x"))).toMatch(/try again/);
  });
});

describe("ridersOnRouteLine", () => {
  it("counts riders, with a quiet line for none", () => {
    expect(ridersOnRouteLine(0)).toBe("No one on your dates yet");
    expect(ridersOnRouteLine(1)).toBe("1 rider on your dates");
    expect(ridersOnRouteLine(4)).toBe("4 riders on your dates");
    expect(ridersOnRouteLine(-2)).toBe("No one on your dates yet");
  });
});
