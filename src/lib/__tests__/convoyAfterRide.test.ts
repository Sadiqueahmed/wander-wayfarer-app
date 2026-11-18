import { describe, expect, it } from "vitest";
import { RIDE_SHARE_DAYS, canWriteRideStory, isConvoyRider, ridePhotos, rideShareWindow } from "@/lib/community/convoys";
import { convoyToStory, parseStory } from "@/lib/stories";

const at = (iso: string) => new Date(iso);
const convoy = { event_date: "2026-12-01T06:00:00+05:30", end_date: "2026-12-04T18:00:00+05:30" };

describe("after the ride: sharing window", () => {
  it("opens 6 hours before departure", () => {
    expect(rideShareWindow(convoy, at("2026-11-30T23:59:00+05:30"))).toBe("early");
    expect(rideShareWindow(convoy, at("2026-12-01T00:00:00+05:30"))).toBe("open");
  });
  it(`stays open ${RIDE_SHARE_DAYS} days after the ride ends, then closes`, () => {
    expect(rideShareWindow(convoy, at("2027-01-03T17:00:00+05:30"))).toBe("open");
    expect(rideShareWindow(convoy, at("2027-01-03T19:00:00+05:30"))).toBe("closed");
  });
  it("counts from departure when there's no back-by date", () => {
    const oneDay = { event_date: convoy.event_date, end_date: null };
    expect(rideShareWindow(oneDay, at("2026-12-31T05:00:00+05:30"))).toBe("open");
    expect(rideShareWindow(oneDay, at("2026-12-31T07:00:00+05:30"))).toBe("closed");
  });
  it("lets riders write the story once the ride opens, with no end", () => {
    expect(canWriteRideStory(convoy, at("2026-11-30T23:00:00+05:30"))).toBe(false);
    expect(canWriteRideStory(convoy, at("2026-12-01T00:00:00+05:30"))).toBe(true);
    expect(canWriteRideStory(convoy, at("2028-01-01T00:00:00+05:30"))).toBe(true);
  });
});

describe("after the ride: who rides", () => {
  const c = {
    creator_id: "org",
    rsvps: [
      { user_id: "going", status: "going" },
      { user_id: "maybe", status: "interested" },
    ],
  };
  it("is the creator, a manager, or a going rider", () => {
    expect(isConvoyRider(c, "org")).toBe(true);
    expect(isConvoyRider(c, "going")).toBe(true);
    expect(isConvoyRider(c, "club-admin", true)).toBe(true);
  });
  it("isn't an interested rider, a stranger, or signed out", () => {
    expect(isConvoyRider(c, "maybe")).toBe(false);
    expect(isConvoyRider(c, "someone")).toBe(false);
    expect(isConvoyRider(c, null)).toBe(false);
  });
});

describe("after the ride: photos", () => {
  it("lists each post's photos in order, keeping post order", () => {
    const photos = ridePhotos([
      {
        id: "p2",
        user_id: "u2",
        profile: { full_name: "Lobsang" },
        post_images: [
          { image_url: "b2", display_order: 1 },
          { image_url: "b1", display_order: 0 },
        ],
      },
      { id: "p1", user_id: "u1", profile: null, post_images: [{ image_url: "a1", display_order: 0 }] },
      { id: "p0", user_id: "u1", post_images: [] },
    ]);
    expect(photos.map((p) => p.url)).toEqual(["b1", "b2", "a1"]);
    expect(photos[0]).toMatchObject({ postId: "p2", authorId: "u2", authorName: "Lobsang" });
    expect(photos[2].authorName).toBeNull();
  });
});

describe("after the ride: a story from a convoy", () => {
  const base = {
    title: "Guwahati riders",
    festival: { name: "Hornbill Festival", state: "Nagaland", plan_destination: "Kisama" },
    route: {
      from: "Guwahati",
      to: "Kohima",
      stops: [{ name: "Guwahati" }, { name: "Dimapur" }, { name: " " }, { name: "Kohima" }],
    },
    night_stop: "Dimapur",
  };

  it("drafts a title, the route, headings and your photos", () => {
    const d = convoyToStory(base, ["https://x/1.jpg", "https://x/2.jpg"]);
    expect(d.title).toBe("Riding to Hornbill Festival");
    expect(d.state).toBe("Nagaland");
    expect(d.category).toBe("bike-expeditions");
    expect(d.cover).toBe("https://x/1.jpg");
    expect(d.destination).toBe("Kisama");
    expect(d.content).toContain("We rode from Guwahati to Kohima, by way of Dimapur.");
    const blocks = parseStory(d.content);
    expect(blocks.filter((b) => b.type === "h2").map((b) => ("text" in b ? b.text : ""))).toEqual([
      "On the road",
      "The night at Dimapur",
      "At Hornbill Festival",
      "What I'd tell the next convoy",
    ]);
    expect(blocks.filter((b) => b.type === "img")).toHaveLength(2);
  });

  it("copes with no route, festival, night stop or photos", () => {
    const d = convoyToStory({ title: "Sunday ride", festival: null, route: null, night_stop: null });
    expect(d.title).toBe("Sunday ride");
    expect(d.state).toBe("");
    expect(d.cover).toBe("");
    expect(d.destination).toBe("");
    expect(d.content.startsWith("## On the road")).toBe(true);
  });

  it("ignores a festival state outside the Northeast list", () => {
    expect(convoyToStory({ ...base, festival: { name: "Fest", state: "Goa" } }).state).toBe("");
  });
});
