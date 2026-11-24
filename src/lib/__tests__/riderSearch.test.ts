import { describe, expect, it } from "vitest";
import { matchRange, readFriendship, riderContextLine, riderSearchTerm } from "@/lib/community/riderSearch";

describe("riderSearchTerm", () => {
  it("waits for 2 characters", () => {
    expect(riderSearchTerm("")).toBeNull();
    expect(riderSearchTerm(" r ")).toBeNull();
    expect(riderSearchTerm("ra")).toBe("ra");
  });

  it("trims and collapses spaces", () => {
    expect(riderSearchTerm("  rahul   das ")).toBe("rahul das");
  });

  it("caps very long input", () => {
    expect(riderSearchTerm("a".repeat(200))).toHaveLength(60);
  });
});

describe("readFriendship", () => {
  it("keeps the four states and treats anything else as none", () => {
    expect(readFriendship("friends")).toBe("friends");
    expect(readFriendship("sent")).toBe("sent");
    expect(readFriendship("received")).toBe("received");
    expect(readFriendship("none")).toBe("none");
    expect(readFriendship("blocked")).toBe("none");
    expect(readFriendship(null)).toBe("none");
  });
});

describe("riderContextLine", () => {
  it("puts mutual friends first, then the shared club", () => {
    expect(riderContextLine({ mutual_count: 2, shared_club: "Brahmaputra Riders", location: "Guwahati" })).toBe(
      "2 mutual friends · Brahmaputra Riders",
    );
  });

  it("says friend for one", () => {
    expect(riderContextLine({ mutual_count: 1, shared_club: null, location: null })).toBe("1 mutual friend");
  });

  it("adds the home town when there's room", () => {
    expect(riderContextLine({ mutual_count: 3, shared_club: null, location: "Tezpur" })).toBe("3 mutual friends · Tezpur");
    expect(riderContextLine({ mutual_count: 0, shared_club: null, location: " Shillong " })).toBe("Shillong");
  });

  it("is empty when there's nothing to say", () => {
    expect(riderContextLine({ mutual_count: 0, shared_club: " ", location: null })).toBe("");
  });
});

describe("matchRange", () => {
  it("finds the typed letters anywhere in the name", () => {
    expect(matchRange("Dipankar Rahul", "rahul")).toEqual([9, 14]);
    expect(matchRange("Rahul Das", "RA")).toEqual([0, 2]);
  });

  it("is null when the letters aren't there", () => {
    expect(matchRange("Rahul", "xyz")).toBeNull();
    expect(matchRange("Rahul", " ")).toBeNull();
  });
});
