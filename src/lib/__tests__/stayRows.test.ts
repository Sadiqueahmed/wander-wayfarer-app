import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHEET_DESCRIPTION,
  ROW_SIZE,
  cardDescription,
  completeness,
  dayKey,
  rankForRow,
  stateRows,
} from "@/lib/listings/stayRows";

const stay = (id: string, state: string | null, extra: Record<string, unknown> = {}) => ({ id, state, ...extra });
const many = (n: number, state: string) => Array.from({ length: n }, (_, i) => stay(`${state}-${i}`, state));

describe("stays rows: grouping", () => {
  it("makes one row per state, the biggest first, with no-state stays last", () => {
    const rows = stateRows([...many(2, "Nagaland"), stay("x", null), ...many(5, "Arunachal Pradesh"), ...many(2, "Assam")], "2026-11-15");
    expect(rows.map((r) => [r.state, r.total])).toEqual([
      ["Arunachal Pradesh", 5],
      ["Assam", 2],
      ["Nagaland", 2],
      [null, 1],
    ]);
  });

  it(`shows at most ${ROW_SIZE} per row but counts them all`, () => {
    const [row] = stateRows(many(35, "Arunachal Pradesh"), "2026-11-15");
    expect(row.stays).toHaveLength(ROW_SIZE);
    expect(row.total).toBe(35);
  });
});

describe("stays rows: order", () => {
  const list = many(20, "Arunachal Pradesh");
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

  it("is the same all day and changes the next day", () => {
    expect(ids(rankForRow(list, "2026-11-15"))).toEqual(ids(rankForRow([...list].reverse(), "2026-11-15")));
    expect(ids(rankForRow(list, "2026-11-16"))).not.toEqual(ids(rankForRow(list, "2026-11-15")));
  });

  it("puts photo, then pin, then price first", () => {
    const ranked = rankForRow(
      [
        stay("bare", "A"),
        stay("price", "A", { price_min: 1500 }),
        stay("pin", "A", { latitude: 27, longitude: 92 }),
        stay("photo", "A", { image_url: "x.jpg" }),
      ],
      "2026-11-15",
    );
    expect(ids(ranked)).toEqual(["photo", "pin", "price", "bare"]);
    expect(completeness(stay("p", "A", { photos: ["a.jpg"] }))).toBe(4);
  });

  it("dates by the local day", () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("stays rows: card text", () => {
  it("hides the importer's default line and keeps real notes", () => {
    expect(cardDescription(DEFAULT_SHEET_DESCRIPTION)).toBeUndefined();
    expect(cardDescription("  ")).toBeUndefined();
    expect(cardDescription("Last 2 km is gravel.")).toBe("Last 2 km is gravel.");
  });

  it("matches the text the sheet importer writes", () => {
    expect(readFileSync("scripts/import-sheet-stays.mjs", "utf8")).toContain(JSON.stringify(DEFAULT_SHEET_DESCRIPTION));
  });
});
