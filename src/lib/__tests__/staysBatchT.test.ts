import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { toWhatsAppNumber } from "@/lib/listings/rentals";

/** P5.7 Batch T: the seed must match what the owner approved on 2026-11-15. */
const sql = readFileSync(resolve(__dirname, "../../../supabase/migrations/20261122120000_stays_batch_t_tawang.sql"), "utf8");
const rows = [...sql.matchAll(/^\s*\('([0-9a-f-]{36})', '(T-\d\d)', '((?:[^']|'')+)', '[^']+', '[^']*', '([^']+)', (NULL|'[^']+'), '(\w+)', '/gm)].map((m) => ({
  id: m[1],
  ref: m[2],
  name: m[3],
  phone: m[4],
  whatsapp: m[5] === "NULL" ? null : m[5].slice(1, -1),
  type: m[6],
}));

describe("Batch T seed (Tawang official list)", () => {
  it("has the 27 approved listings with unique ids, without the duplicate T-15", () => {
    expect(rows).toHaveLength(27);
    expect(new Set(rows.map((r) => r.id)).size).toBe(27);
    expect(rows.map((r) => r.ref)).not.toContain("T-15");
  });

  it("holds only homestays and guesthouses, no hotels", () => {
    expect(new Set(rows.map((r) => r.type))).toEqual(new Set(["homestay", "guesthouse"]));
    expect(rows.filter((r) => r.type === "guesthouse")).toHaveLength(5);
  });

  it("stores numbers the database accepts, and WhatsApp only on mobiles", () => {
    for (const r of rows) {
      expect(r.phone).toMatch(/^\+?[0-9 ]{7,16}$/);
      if (r.whatsapp) expect(toWhatsAppNumber(r.whatsapp)).not.toBeNull();
    }
    expect(rows.filter((r) => !r.whatsapp).map((r) => r.ref)).toEqual(["T-07", "T-09", "T-13"]);
  });

  it("goes live as verified with the source credited", () => {
    expect(sql).toContain("'verified'");
    expect(sql).toContain("tawang.nic.in, updated 08.10.2026");
    expect(sql).toContain("ON CONFLICT (id) DO NOTHING");
  });
});
