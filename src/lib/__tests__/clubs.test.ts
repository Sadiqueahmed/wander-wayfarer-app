import { describe, expect, it } from "vitest";
import {
  EMPTY_CLUB,
  EMPTY_EVENT,
  clubDraftError,
  readClubTab,
  clubDraftToRow,
  clubErrorMessage,
  clubKindLabel,
  countByKind,
  countRsvps,
  eventDraftError,
  eventDraftToRow,
  eventTypeLabel,
  filterClubs,
  isEventFull,
  isEventOver,
  rsvpSummary,
  splitEvents,
  toLocalInput,
} from "@/lib/community/clubs";

const NOW = new Date("2026-11-10T10:00:00Z");

describe("club form", () => {
  it("needs a name of 3–80 characters and a known kind", () => {
    expect(clubDraftError({ ...EMPTY_CLUB, name: "  ab " })).toMatch(/name/);
    expect(clubDraftError({ ...EMPTY_CLUB, name: "x".repeat(81) })).toMatch(/80/);
    expect(clubDraftError({ ...EMPTY_CLUB, name: "Riders", community_type: "nope" as never })).toMatch(/kind/);
    expect(clubDraftError({ ...EMPTY_CLUB, name: "Brahmaputra Riders" })).toBeNull();
  });

  it("caps the summary, about and rules", () => {
    const ok = { ...EMPTY_CLUB, name: "Riders" };
    expect(clubDraftError({ ...ok, description: "x".repeat(301) })).toMatch(/300/);
    expect(clubDraftError({ ...ok, about: "x".repeat(3001) })).toMatch(/3000/);
    expect(clubDraftError({ ...ok, rules: "x".repeat(2001) })).toMatch(/2000/);
  });

  it("trims values and turns blanks into null", () => {
    expect(clubDraftToRow({ ...EMPTY_CLUB, name: "  Riders ", city: " ", description: " Weekend rides " })).toEqual({
      name: "Riders",
      community_type: "biker_club",
      city: null,
      description: "Weekend rides",
      about: null,
      rules: null,
      is_private: false,
    });
  });
});

describe("event form", () => {
  const base = { ...EMPTY_EVENT, title: "Sunday ride", starts: "2026-11-15T07:30" };

  it("needs a title and a start in the future", () => {
    expect(eventDraftError({ ...base, title: "ab" }, NOW)).toMatch(/title/);
    expect(eventDraftError({ ...base, starts: "" }, NOW)).toMatch(/start/);
    expect(eventDraftError({ ...base, starts: "2026-11-01T07:30" }, NOW)).toMatch(/future/);
    expect(eventDraftError(base, NOW)).toBeNull();
  });

  it("rejects an end before the start and bad spot counts", () => {
    expect(eventDraftError({ ...base, ends: "2026-11-15T06:00" }, NOW)).toMatch(/before/);
    expect(eventDraftError({ ...base, max_attendees: "0" }, NOW)).toMatch(/Spots/);
    expect(eventDraftError({ ...base, max_attendees: "2.5" }, NOW)).toMatch(/Spots/);
    expect(eventDraftError({ ...base, max_attendees: "1001" }, NOW)).toMatch(/Spots/);
    expect(eventDraftError({ ...base, max_attendees: "12" }, NOW)).toBeNull();
  });

  it("converts to a row with ISO dates and an optional limit", () => {
    const row = eventDraftToRow({ ...base, location: " Police Bazar ", max_attendees: "" });
    expect(row.event_date).toBe(new Date("2026-11-15T07:30").toISOString());
    expect(row.end_date).toBeNull();
    expect(row.location).toBe("Police Bazar");
    expect(row.max_attendees).toBeNull();
    expect(eventDraftToRow({ ...base, max_attendees: "8" }).max_attendees).toBe(8);
  });

  it("round-trips a date through the datetime-local input", () => {
    const iso = new Date("2026-11-15T07:30").toISOString();
    expect(toLocalInput(iso)).toBe("2026-11-15T07:30");
    expect(toLocalInput(null)).toBe("");
    expect(toLocalInput("not a date")).toBe("");
  });
});

describe("directory filters", () => {
  const clubs = [
    { name: "Brahmaputra Riders", community_type: "biker_club", city: "Guwahati", description: "Weekend rides" },
    { name: "Khasi Hills Trekkers", community_type: "trekking", city: "Shillong", description: null },
    { name: "Lens North East", community_type: "photography", city: null, description: "Photo walks in Guwahati" },
  ];

  it("filters by kind and searches name, city and summary", () => {
    expect(filterClubs(clubs, "all", "").length).toBe(3);
    expect(filterClubs(clubs, "trekking", "").map((c) => c.name)).toEqual(["Khasi Hills Trekkers"]);
    expect(filterClubs(clubs, "all", "guwahati").map((c) => c.name)).toEqual(["Brahmaputra Riders", "Lens North East"]);
    expect(filterClubs(clubs, "biker_club", "shillong")).toEqual([]);
  });

  it("counts clubs per kind", () => {
    expect(countByKind(clubs)).toEqual({ all: 3, biker_club: 1, trekking: 1, photography: 1 });
  });

  it("labels kinds and event types", () => {
    expect(clubKindLabel("travel_group")).toBe("Travel group");
    expect(clubKindLabel("weird")).toBe("Club");
    expect(eventTypeLabel("cleanup")).toBe("Clean-up");
    expect(eventTypeLabel(undefined)).toBe("Event");
  });
});

describe("events and RSVPs", () => {
  const ev = (start: string, end: string | null = null) => ({ event_date: start, end_date: end });

  it("treats an event as over once its end (or start) has passed", () => {
    expect(isEventOver(ev("2026-11-10T09:00:00Z"), NOW)).toBe(true);
    expect(isEventOver(ev("2026-11-10T09:00:00Z", "2026-11-10T18:00:00Z"), NOW)).toBe(false);
    expect(isEventOver(ev("2026-11-12T09:00:00Z"), NOW)).toBe(false);
  });

  it("splits upcoming (soonest first) from past (latest first)", () => {
    const a = ev("2026-11-20T09:00:00Z");
    const b = ev("2026-11-12T09:00:00Z");
    const c = ev("2026-11-01T09:00:00Z");
    const d = ev("2026-11-05T09:00:00Z");
    expect(splitEvents([a, c, b, d], NOW)).toEqual({ upcoming: [b, a], past: [d, c] });
  });

  it("counts and summarises RSVPs, with a limit", () => {
    const counts = countRsvps([{ status: "going" }, { status: "going" }, { status: "interested" }, { status: "other" }]);
    expect(counts).toEqual({ going: 2, interested: 1 });
    expect(rsvpSummary(counts, null)).toBe("2 going · 1 interested");
    expect(rsvpSummary({ going: 3, interested: 0 }, 10)).toBe("3 of 10 going");
    expect(rsvpSummary({ going: 10, interested: 2 }, 10)).toBe("Full: 10 of 10 going · 2 interested");
    expect(isEventFull({ going: 10, interested: 0 }, 10)).toBe(true);
    expect(isEventFull({ going: 10, interested: 0 }, null)).toBe(false);
  });

  it("turns database errors into plain messages", () => {
    expect(clubErrorMessage({ message: "club_limit" }, "x")).toMatch(/3 clubs a day/);
    expect(clubErrorMessage({ message: "event_full" }, "x")).toMatch(/filled up/);
    expect(clubErrorMessage({ code: "42501" }, "x")).toMatch(/permission/);
    expect(clubErrorMessage(null, "fallback")).toBe("fallback");
  });
});

describe("readClubTab", () => {
  it("reads known tabs and falls back to events", () => {
    expect(readClubTab("members")).toBe("members");
    expect(readClubTab(" About ")).toBe("about");
    expect(readClubTab("nope")).toBe("events");
    expect(readClubTab(null)).toBe("events");
  });
});
