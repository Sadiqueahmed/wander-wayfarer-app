import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { EXPORT_SOURCES, collectExport, exportFileName, type FetchRows } from "@/lib/account/exportData";
import { canConfirmDelete } from "@/lib/account/deleteAccount";

const ME = "11111111-1111-1111-1111-111111111111";
const OTHER = "22222222-2222-2222-2222-222222222222";

/** A tiny in-memory database that only answers rows matching the asked column. */
const db: Record<string, Record<string, unknown>[]> = {
  profiles: [{ id: "p1", user_id: ME }, { id: "p2", user_id: OTHER }],
  trips: [{ id: "t1", user_id: ME }, { id: "t2", user_id: OTHER }],
  waypoints: [{ id: "w1", trip_id: "t1" }, { id: "w2", trip_id: "t2" }],
  friend_requests: [
    { id: "f1", sender_id: ME, receiver_id: OTHER },
    { id: "f2", sender_id: OTHER, receiver_id: ME },
  ],
  conversations: [{ id: "c1", participant_1: ME, participant_2: ME }],
};
const fetchRows: FetchRows = async (table, column, value) => {
  if (table === "notifications") throw new Error("permission denied");
  return (db[table] ?? []).filter((r) => r[column] === value);
};

describe("download my data", () => {
  it("collects only your rows, once each, with your trips' stops", async () => {
    const out = await collectExport(fetchRows, ME, "me@example.com", new Date("2026-11-15T10:00:00Z"));
    expect(out.data.profiles).toEqual([{ id: "p1", user_id: ME }]);
    expect(out.data.trips.map((t) => t.id)).toEqual(["t1"]);
    expect(out.data.waypoints.map((w) => w.id)).toEqual(["w1"]);
    expect(out.data.friend_requests.map((f) => f.id).sort()).toEqual(["f1", "f2"]);
    expect(out.data.conversations).toHaveLength(1);
    expect(JSON.stringify(out.data)).not.toContain('"p2"');
    expect(out.about.account).toEqual({ id: ME, email: "me@example.com" });
    expect(out.about.exported_at).toBe("2026-11-15T10:00:00.000Z");
  });

  it("lists a part that fails instead of stopping", async () => {
    const out = await collectExport(fetchRows, ME, null);
    expect(out.errors.notifications).toBe("permission denied");
    expect(out.data.notifications).toBeUndefined();
    expect(Object.keys(out.about.sections)).toHaveLength(EXPORT_SOURCES.length + 1);
  });

  it("reports progress to the end", async () => {
    const seen: number[] = [];
    await collectExport(fetchRows, ME, null, new Date(), (done, total) => {
      seen.push(done);
      expect(total).toBe(EXPORT_SOURCES.length + 1);
    });
    expect(seen.at(-1)).toBe(EXPORT_SOURCES.length + 1);
  });

  it("names the file by date", () => {
    expect(exportFileName(new Date("2026-11-15T23:00:00Z"))).toBe("ridgeloom-data-2026-11-15.json");
  });
});

describe("delete confirmation", () => {
  it("needs the word DELETE, in any case", () => {
    expect(canConfirmDelete("DELETE")).toBe(true);
    expect(canConfirmDelete(" delete ")).toBe(true);
    expect(canConfirmDelete("Delete it")).toBe(false);
    expect(canConfirmDelete("")).toBe(false);
  });
});
