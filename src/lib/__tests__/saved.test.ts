import { describe, expect, it, vi } from "vitest";

// exportData loads the Supabase client, which needs localStorage; tests never call it.
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { idsOf, isAlreadySaved, signInToSave, toggled, type SavedRow } from "@/lib/saved";
import { EXPORT_SOURCES } from "@/lib/account/exportData";

const rows: SavedRow[] = [
  { kind: "stay", item_id: "old", created_at: "2026-11-01T00:00:00Z" },
  { kind: "place", item_id: "ziro", created_at: "2026-11-10T00:00:00Z" },
  { kind: "stay", item_id: "new", created_at: "2026-11-14T00:00:00Z" },
];

describe("saved: lists", () => {
  it("keeps one kind, newest save first", () => {
    expect(idsOf(rows, "stay")).toEqual(["new", "old"]);
    expect(idsOf(rows, "place")).toEqual(["ziro"]);
    expect(idsOf(undefined, "stay")).toEqual([]);
  });
});

describe("saved: toggling", () => {
  it("adds a new save at the front", () => {
    const next = toggled(rows, "stay", "cedar", "2026-11-15T00:00:00Z");
    expect(idsOf(next, "stay")).toEqual(["cedar", "new", "old"]);
    expect(toggled(undefined, "stay", "cedar")).toHaveLength(1);
  });

  it("removes a saved one, only of that kind", () => {
    const withPlaceNamedOld = [...rows, { kind: "place" as const, item_id: "old", created_at: "2026-11-02T00:00:00Z" }];
    const next = toggled(withPlaceNamedOld, "stay", "old");
    expect(idsOf(next, "stay")).toEqual(["new"]);
    expect(idsOf(next, "place")).toContain("old");
  });

  it("treats a repeat save as already saved", () => {
    expect(isAlreadySaved({ code: "23505" })).toBe(true);
    expect(isAlreadySaved({ code: "42501" })).toBe(false);
    expect(isAlreadySaved(null)).toBe(false);
  });
});

describe("saved: signed out", () => {
  it("goes to sign-in and back to the same page", () => {
    expect(signInToSave("/stays", "?state=Nagaland")).toBe("/auth?redirect=%2Fstays%3Fstate%3DNagaland");
  });

  it("is in the data download", () => {
    expect(EXPORT_SOURCES.some((s) => s.table === "saved_items")).toBe(true);
  });
});
