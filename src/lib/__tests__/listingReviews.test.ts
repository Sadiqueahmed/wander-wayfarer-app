import { describe, expect, it } from "vitest";
import { indiaDay, reviewAccess, reviewOpensOn, shortDay } from "@/lib/listings/reviews";

describe("indiaDay", () => {
  it("rolls over at midnight IST, not UTC", () => {
    expect(indiaDay(new Date("2026-11-09T18:29:00Z"))).toBe("2026-11-09");
    expect(indiaDay(new Date("2026-11-09T18:31:00Z"))).toBe("2026-11-10");
  });
});

describe("reviewOpensOn", () => {
  it("is the check-in date when there is one", () => {
    expect(reviewOpensOn({ start_date: "2026-12-01", created_at: "2026-11-09T10:00:00Z" })).toBe("2026-12-01");
  });
  it("is the day after the enquiry (IST) without dates", () => {
    expect(reviewOpensOn({ start_date: null, created_at: "2026-11-09T10:00:00Z" })).toBe("2026-11-10");
    // 23:45 IST on the 9th is still the 9th in India
    expect(reviewOpensOn({ start_date: null, created_at: "2026-11-09T18:15:00Z" })).toBe("2026-11-10");
    // 00:15 IST on the 10th
    expect(reviewOpensOn({ start_date: null, created_at: "2026-11-09T18:45:00Z" })).toBe("2026-11-11");
  });
  it("crosses month ends", () => {
    expect(reviewOpensOn({ start_date: null, created_at: "2026-11-30T06:00:00Z" })).toBe("2026-12-01");
  });
});

describe("reviewAccess", () => {
  const today = "2026-11-10";
  it("signed out, host and no enquiry", () => {
    expect(reviewAccess({ signedIn: false, isHost: false, enquiries: [], today })).toEqual({ kind: "signed_out" });
    expect(reviewAccess({ signedIn: true, isHost: true, enquiries: [{ start_date: "2026-01-01", created_at: "2026-01-01" }], today })).toEqual({
      kind: "host",
    });
    expect(reviewAccess({ signedIn: true, isHost: false, enquiries: [], today })).toEqual({ kind: "no_enquiry" });
  });
  it("opens on the earliest enquiry's date", () => {
    const enquiries = [
      { start_date: "2026-12-20", created_at: "2026-11-01T10:00:00Z" },
      { start_date: "2026-11-25", created_at: "2026-11-02T10:00:00Z" },
    ];
    expect(reviewAccess({ signedIn: true, isHost: false, enquiries, today })).toEqual({ kind: "not_yet", opens: "2026-11-25" });
    expect(reviewAccess({ signedIn: true, isHost: false, enquiries, today: "2026-11-25" })).toEqual({ kind: "open" });
  });
  it("an undated enquiry from yesterday is open today", () => {
    expect(reviewAccess({ signedIn: true, isHost: false, enquiries: [{ start_date: null, created_at: "2026-11-09T05:00:00Z" }], today })).toEqual({
      kind: "open",
    });
  });
});

describe("shortDay", () => {
  it("formats without shifting the day", () => {
    expect(shortDay("2026-11-25")).toMatch(/^25 Nov$/);
  });
});
