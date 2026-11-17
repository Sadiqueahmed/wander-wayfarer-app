import { describe, expect, it } from "vitest";
import { convoyCountLabel } from "@/lib/community/convoys";
import { EMPTY_EVENT, EVENT_TYPES, clubErrorMessage, eventDraftError, eventDraftToRow, eventToDraft, eventTypeLabel, toLocalInput } from "@/lib/community/clubs";

const now = new Date("2026-11-20T10:00:00+05:30");
const convoy = { ...EMPTY_EVENT, title: "Guwahati to Hornbill", event_type: "convoy" as const, starts: "2026-11-29T06:00" };

describe("convoys", () => {
  it("counts convoys", () => {
    expect(convoyCountLabel(1, "riding")).toBe("1 convoy riding");
    expect(convoyCountLabel(3, "riding")).toBe("3 convoys riding");
    expect(convoyCountLabel(2, "rode")).toBe("2 convoys rode there");
  });

  it("is a kind of event, matching the database check", () => {
    expect(EVENT_TYPES.map((t) => t.value)).toEqual(["ride", "meetup", "trek", "cleanup", "other", "convoy"]);
    expect(eventTypeLabel("convoy")).toBe("Convoy");
  });

  it("needs a festival", () => {
    expect(eventDraftError(convoy, now)).toBe("Pick the festival this convoy rides to.");
    expect(eventDraftError({ ...convoy, festival_id: "f1" }, now)).toBeNull();
  });

  it("only a convoy carries a festival", () => {
    expect(eventDraftToRow({ ...convoy, festival_id: "f1" }).festival_id).toBe("f1");
    expect(eventDraftToRow({ ...convoy, event_type: "ride", festival_id: "f1" }).festival_id).toBeNull();
  });

  it("round-trips an event into the form", () => {
    const d = eventToDraft({
      title: "T",
      event_type: "convoy",
      event_date: "2026-11-29T00:30:00Z",
      end_date: null,
      location: null,
      description: "d",
      max_attendees: 12,
      festival_id: "f1",
    });
    expect(d).toMatchObject({ title: "T", event_type: "convoy", ends: "", location: "", max_attendees: "12", festival_id: "f1" });
    expect(d.starts).toBe(toLocalInput("2026-11-29T00:30:00Z"));
  });

  it("explains the convoy errors from the database", () => {
    expect(clubErrorMessage({ message: "convoy_limit" }, "x")).toMatch(/3 open convoys a day/);
    expect(clubErrorMessage({ message: "festival_over" }, "x")).toMatch(/still coming up/);
  });
});
