import { describe, expect, it } from "vitest";
import { eventIdFromLink, pushButtonFor } from "../../../supabase/functions/_shared/notificationPush";

const E = "33333333-3333-4333-8333-333333333333";
const A = "44444444-4444-4444-8444-444444444444";

describe("pushButtonFor (N3b-2)", () => {
  it("a new convoy: I'm going", () => {
    expect(pushButtonFor({ type: "club-event", link: `/convoys/${E}`, actor_id: A })).toEqual({ kind: "rsvp", target: E, action: "going", label: "I'm going" });
  });

  it("a new club ride: I'm going, from the event in its link", () => {
    expect(pushButtonFor({ type: "club-event", link: `/community/c1?tab=events&event=${E}`, actor_id: A })?.target).toBe(E);
  });

  it("an old club link without the event: no button", () => {
    expect(pushButtonFor({ type: "club-event", link: "/community/c1?tab=events", actor_id: A })).toBeNull();
  });

  it("a friend request: Accept, for its sender", () => {
    expect(pushButtonFor({ type: "friend-request", link: null, actor_id: A })).toEqual({ kind: "friend", target: A, action: "accept", label: "Accept" });
    expect(pushButtonFor({ type: "friend-request", link: null, actor_id: null })).toBeNull();
  });

  it("everything else: no button", () => {
    for (const type of ["comment", "convoy-live", "event-changed", "friend-accepted"]) {
      expect(pushButtonFor({ type, link: `/convoys/${E}`, actor_id: A })).toBeNull();
    }
  });
});

describe("eventIdFromLink", () => {
  it("reads only real ids", () => {
    expect(eventIdFromLink(`/convoys/${E}#plan`)).toBe(E);
    expect(eventIdFromLink(`/convoys/${E}x`)).toBeNull();
    expect(eventIdFromLink("/convoys/abc")).toBeNull();
    expect(eventIdFromLink(null)).toBeNull();
  });
});
