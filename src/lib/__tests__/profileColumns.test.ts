import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PUBLIC_PROFILE_COLUMNS, SIGNED_IN_PROFILE_COLUMNS } from "@/lib/profileColumns";

const cols = (list: string) => list.split(",").map((c) => c.trim()).sort();

describe("public profile columns", () => {
  it("leave out what only signed-in riders may read", () => {
    for (const c of SIGNED_IN_PROFILE_COLUMNS) expect(cols(PUBLIC_PROFILE_COLUMNS)).not.toContain(c);
  });

  it("match the anon grant in the migration exactly", () => {
    const sql = readFileSync("supabase/migrations/20261225120000_anon_read_limits.sql", "utf8");
    const grant = sql.match(/GRANT SELECT \(([^)]*)\)\s+ON public\.profiles TO anon/);
    expect(grant).not.toBeNull();
    expect(cols(grant![1])).toEqual(cols(PUBLIC_PROFILE_COLUMNS));
  });
});
