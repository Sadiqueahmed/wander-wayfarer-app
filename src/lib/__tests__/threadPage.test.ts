import { describe, expect, it } from "vitest";
import { chronological, mayHaveEarlier, THREAD_PAGE } from "@/lib/threadPage";

describe("threadPage", () => {
  it("turns newest-first rows into reading order without touching the input", () => {
    const rows = [{ id: 3 }, { id: 2 }, { id: 1 }];
    expect(chronological(rows).map((r) => r.id)).toEqual([1, 2, 3]);
    expect(rows.map((r) => r.id)).toEqual([3, 2, 1]);
  });

  it("handles no rows", () => {
    expect(chronological(null)).toEqual([]);
    expect(chronological(undefined)).toEqual([]);
  });

  it("offers earlier rows only when a full page came back", () => {
    expect(mayHaveEarlier(THREAD_PAGE, THREAD_PAGE)).toBe(true);
    expect(mayHaveEarlier(THREAD_PAGE - 1, THREAD_PAGE)).toBe(false);
    expect(mayHaveEarlier(0, THREAD_PAGE)).toBe(false);
  });
});
