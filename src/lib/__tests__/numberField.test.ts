import { describe, expect, it } from "vitest";
import { parseNumberField } from "@/lib/planner/numberField";

describe("parseNumberField", () => {
  it("lets the box be empty while typing", () => {
    expect(parseNumberField("")).toBeNull();
  });
  it("reads rupee amounts the way riders type them", () => {
    expect(parseNumberField("50000")).toBe(50000);
    expect(parseNumberField("50,000")).toBe(50000);
    expect(parseNumberField("₹ 1,20,000")).toBe(120000);
  });
  it("takes decimals only where allowed", () => {
    expect(parseNumberField("104.5")).toBeNull();
    expect(parseNumberField("104.5", { decimals: true })).toBe(104.5);
    expect(parseNumberField(".", { decimals: true })).toBeNull();
  });
  it("rejects junk and values under the minimum", () => {
    expect(parseNumberField("12a")).toBeNull();
    expect(parseNumberField("-5")).toBeNull();
    expect(parseNumberField("0", { min: 1 })).toBeNull();
  });
});
