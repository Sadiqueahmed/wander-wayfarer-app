import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { contributionHref, hasContributions, summarize, type AddedItem, type ConfirmedItem } from "@/lib/contributions";

const added = (kind: "place" | "help", verification: "verified" | "community"): AddedItem => ({
  id: Math.random().toString(36),
  kind,
  name: "x",
  slug: kind === "place" ? "x" : null,
  verification,
  confirmations: 0,
  createdAt: "2026-11-01T00:00:00Z",
});
const confirmed = (verification: "verified" | "community"): ConfirmedItem => ({
  id: Math.random().toString(36),
  kind: "place",
  name: "y",
  slug: "y",
  verification,
  confirmedAt: "2026-11-02T00:00:00Z",
});

describe("contributor credit", () => {
  it("counts added, verified, waiting and confirmed", () => {
    const s = summarize({
      added: [added("place", "verified"), added("place", "community"), added("help", "verified")],
      confirmed: [confirmed("verified"), confirmed("community")],
    });
    expect(s).toEqual({ added: 3, addedVerified: 2, addedWaiting: 1, confirmed: 2, helpedVerify: 1 });
  });

  it("is empty with nothing added or confirmed", () => {
    expect(hasContributions({ added: [], confirmed: [] })).toBe(false);
    expect(hasContributions({ added: [], confirmed: [confirmed("community")] })).toBe(true);
    expect(summarize({ added: [], confirmed: [] }).added).toBe(0);
  });

  it("links places to their page and help points to Road", () => {
    expect(contributionHref({ kind: "place", slug: "dzukou", id: "1" })).toBe("/explore/dzukou");
    expect(contributionHref({ kind: "place", slug: null, id: "abc" })).toBe("/explore/abc");
    expect(contributionHref({ kind: "help", slug: null, id: "h" })).toBe("/road#help");
  });
});
