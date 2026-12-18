import { describe, expect, it } from "vitest";
import { convoyCountLabel, convoyCountsByFestival, convoyGoal } from "@/lib/community/convoys";
import { EMPTY_EVENT, EVENT_TYPES, PACES, clubErrorMessage, eventDraftError, eventDraftToRow, eventToDraft, eventTypeLabel, paceLabel, toLocalInput } from "@/lib/community/clubs";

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

import {
  meetingDirectionsHref,
  readConvoyRoute,
  routeDirectionsHref,
  routeFacts,
  vehiclesLabel,
} from "@/lib/community/convoys";
import { ROUTE_KEEP, ROUTE_NONE } from "@/lib/community/clubs";
import { notificationKind } from "@/lib/notifications";

const ROUTE = {
  from: "Guwahati",
  to: "Kohima",
  distance_km: 342.5,
  duration_min: 545,
  summary: "NH27, NH29",
  path: [
    { lat: 26.14, lng: 91.73 },
    { lat: 25.9, lng: 93.72 },
    { lat: 25.67, lng: 94.11 },
  ],
  stops: [
    { name: "Guwahati", lat: 26.14, lng: 91.73 },
    { name: "Dimapur", lat: 25.9, lng: 93.72 },
    { name: "Kohima", lat: 25.67, lng: 94.11 },
  ],
};

describe("convoy plan (step 2)", () => {
  const plan = { ...convoy, festival_id: "f1" };

  it("saves the plan only on convoys", () => {
    const row = eventDraftToRow({ ...plan, meeting: [91.75, 26.18], night_stop: " Camp at Kisama ", vehicles: ["bike"], pillion_seats: "2" });
    expect(row).toMatchObject({ meeting_lat: 26.18, meeting_lng: 91.75, night_stop: "Camp at Kisama", vehicles: ["bike"], pillion_seats: 2 });
    const ride = eventDraftToRow({ ...plan, event_type: "ride", meeting: [91.75, 26.18], night_stop: "x", vehicles: ["car"], pillion_seats: "1" });
    expect(ride).toMatchObject({ meeting_lat: null, meeting_lng: null, night_stop: null, vehicles: [], pillion_seats: null });
  });

  it("checks the WhatsApp link and seats", () => {
    expect(eventDraftError({ ...plan, whatsapp_url: "https://chat.whatsapp.com/AbCdEfGhIjKl" }, now)).toBeNull();
    expect(eventDraftError({ ...plan, whatsapp_url: "https://wa.me/919999999999" }, now)).toMatch(/WhatsApp group invite/);
    expect(eventDraftError({ ...plan, pillion_seats: "-1" }, now)).toMatch(/Pillion seats/);
    expect(eventDraftError({ ...plan, night_stop: "x".repeat(201) }, now)).toMatch(/night stop/);
  });

  it("reads an existing plan back into the form", () => {
    const d = eventToDraft(
      { title: "T", event_type: "convoy", event_date: "2026-11-29T00:30:00Z", end_date: null, location: null, description: null, max_attendees: null, festival_id: "f1", meeting_lat: 26.18, meeting_lng: 91.75, night_stop: "Camp", vehicles: ["bike", "truck"], pillion_seats: 0, route: ROUTE },
      "https://chat.whatsapp.com/AbCdEfGhIjKl",
    );
    expect(d).toMatchObject({ meeting: [91.75, 26.18], night_stop: "Camp", vehicles: ["bike"], pillion_seats: "0", route_trip: ROUTE_KEEP, whatsapp_url: "https://chat.whatsapp.com/AbCdEfGhIjKl" });
    expect(eventToDraft({ title: "T", event_type: "convoy", event_date: "2026-11-29T00:30:00Z", end_date: null, location: null, description: null, max_attendees: null }).route_trip).toBe(ROUTE_NONE);
  });

  it("reads the route snapshot defensively", () => {
    expect(readConvoyRoute(ROUTE)?.stops).toHaveLength(3);
    expect(readConvoyRoute(null)).toBeNull();
    expect(readConvoyRoute({ path: [{ lat: 1, lng: 2 }] })).toBeNull();
    expect(readConvoyRoute({ ...ROUTE, stops: [{ lat: 1 }], distance_km: "x" })).toMatchObject({ stops: [], distance_km: null });
  });

  it("describes the route and hands off to Google Maps", () => {
    expect(routeFacts(ROUTE)).toBe("343 km · about 9 h");
    expect(routeFacts({ distance_km: null, duration_min: 45 })).toBe("about 45 min");
    const href = new URL(routeDirectionsHref(readConvoyRoute(ROUTE)!));
    expect(href.hostname).toBe("www.google.com");
    expect(href.searchParams.get("origin")).toBe("26.14000,91.73000");
    expect(href.searchParams.get("destination")).toBe("25.67000,94.11000");
    expect(href.searchParams.get("waypoints")).toBe("25.90000,93.72000");
    expect(meetingDirectionsHref(26.18, 91.75)).toBe("https://www.google.com/maps/dir/?api=1&destination=26.18000,91.75000");
  });

  it("labels vehicles and the new notifications", () => {
    expect(vehiclesLabel(["bike", "car"])).toBe("Bikes and cars");
    expect(vehiclesLabel(["car"])).toBe("Cars");
    expect(vehiclesLabel([])).toBe("");
    expect(notificationKind("event-changed")).toBe("event");
    expect(notificationKind("event-cancelled")).toBe("event");
  });
});

import { RIDE_OPENS_HOURS, readConvoyLive, rideOpensAt, rideWindow } from "@/lib/community/convoys";

describe("convoy ride day (step 3)", () => {
  const depart = "2026-12-01T06:00:00+05:30";

  it("opens 6 hours before departure, like start_convoy_ride", () => {
    expect(RIDE_OPENS_HOURS).toBe(6);
    expect(rideWindow({ event_date: depart, end_date: null }, new Date("2026-11-30T23:59:00+05:30"))).toBe("early");
    expect(rideWindow({ event_date: depart, end_date: null }, new Date("2026-12-01T00:00:00+05:30"))).toBe("open");
    expect(rideOpensAt(depart).toISOString()).toBe(new Date("2026-12-01T00:00:00+05:30").toISOString());
  });

  it("closes at back-by, or a day after departure without one", () => {
    const back = "2026-12-03T18:00:00+05:30";
    expect(rideWindow({ event_date: depart, end_date: back }, new Date("2026-12-03T17:00:00+05:30"))).toBe("open");
    expect(rideWindow({ event_date: depart, end_date: back }, new Date("2026-12-03T18:01:00+05:30"))).toBe("over");
    expect(rideWindow({ event_date: depart, end_date: null }, new Date("2026-12-02T05:59:00+05:30"))).toBe("open");
    expect(rideWindow({ event_date: depart, end_date: null }, new Date("2026-12-02T06:01:00+05:30"))).toBe("over");
  });

  it("reads the live status, and nothing when no ride is on", () => {
    expect(readConvoyLive(null)).toBeNull();
    expect(readConvoyLive({})).toBeNull();
    expect(readConvoyLive({ id: "r1", started_at: "2026-12-01T06:10:00Z", riders: 4, joined: true })).toEqual({
      id: "r1",
      startedAt: "2026-12-01T06:10:00Z",
      riders: 4,
      joined: true,
    });
    expect(readConvoyLive({ id: "r1" })).toEqual({ id: "r1", startedAt: "", riders: 0, joined: false });
  });

  it("files the convoy-live notice under events", () => {
    expect(notificationKind("convoy-live")).toBe("event");
  });
});

describe("convoyCountsByFestival", () => {
  it("counts convoys per festival and skips ones without a festival", () => {
    const counts = convoyCountsByFestival([{ festival_id: "h" }, { festival_id: "h" }, { festival_id: "s" }, { festival_id: null }, {}]);
    expect(counts.get("h")).toBe(2);
    expect(counts.get("s")).toBe(1);
    expect(counts.size).toBe(2);
  });
});

describe("cafe rides (R1.45f)", () => {
  const ride = { ...convoy, title: "Sunday breakfast ride", destination_id: "c1" };

  it("a cafe is enough, no festival needed", () => {
    expect(eventDraftError(ride, now)).toBeNull();
  });

  it("rides to the cafe, never to a festival as well (matches the database check)", () => {
    const row = eventDraftToRow({ ...ride, festival_id: "f1" });
    expect(row.destination_id).toBe("c1");
    expect(row.festival_id).toBeNull();
    expect(eventDraftToRow({ ...convoy, festival_id: "f1" }).destination_id).toBeNull();
    expect(eventDraftToRow({ ...ride, event_type: "ride" }).destination_id).toBeNull();
  });

  it("keeps the pace on convoys only, same values as the database", () => {
    expect(PACES.map((p) => p.value)).toEqual(["easy", "steady", "quick"]);
    expect(eventDraftToRow({ ...ride, pace: "easy" }).pace).toBe("easy");
    expect(eventDraftToRow({ ...ride, pace: "" }).pace).toBeNull();
    expect(eventDraftToRow({ ...ride, event_type: "ride", pace: "easy" }).pace).toBeNull();
    expect(paceLabel("steady")).toBe("Steady pace");
    expect(paceLabel("racing")).toBeNull();
  });

  it("round-trips the cafe and pace into the form, dropping an unknown pace", () => {
    const base = { title: "T", event_type: "convoy", event_date: "2026-11-29T00:30:00Z", end_date: null, location: null, description: null, max_attendees: null };
    expect(eventToDraft({ ...base, destination_id: "c1", pace: "quick" })).toMatchObject({ destination_id: "c1", pace: "quick" });
    expect(eventToDraft({ ...base, destination_id: "c1", pace: "racing" }).pace).toBe("");
  });

  it("links a convoy to its cafe or festival", () => {
    expect(convoyGoal({ cafe: { slug: "cafe-x", name: "Cafe X" }, festival: null })).toEqual({ kind: "cafe", name: "Cafe X", to: "/explore/cafe-x" });
    expect(convoyGoal({ cafe: null, festival: { slug: "hornbill-2026", name: "Hornbill" } })).toEqual({ kind: "festival", name: "Hornbill", to: "/festivals/hornbill-2026" });
    expect(convoyGoal({ cafe: null, festival: null })).toBeNull();
  });

  it("explains a ride to a closed cafe", () => {
    expect(clubErrorMessage({ message: "cafe_closed" }, "x")).toMatch(/cafe has closed/);
  });
});
