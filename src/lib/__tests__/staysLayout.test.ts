import { describe, expect, it } from "vitest";
import { nonEmptyOptions } from "@/lib/filterOptions";
import { staysView } from "@/lib/listings/stays";

describe("stays page view", () => {
  it("shows rentals for ?show=rentals and for old #transport links", () => {
    expect(staysView("rentals")).toBe("rentals");
    expect(staysView(null, "#transport")).toBe("rentals");
    expect(staysView(null)).toBe("stays");
    expect(staysView("anything", "#top")).toBe("stays");
  });
});

describe("filter chips", () => {
  const opts = [
    { value: "all", label: "All states", count: 27 },
    { value: "Assam", label: "Assam", count: 0 },
    { value: "Arunachal Pradesh", label: "Arunachal", count: 27 },
    { value: "Sikkim", label: "Sikkim", count: 0 },
    { value: "x", label: "No count" },
  ];

  it("hides options that would lead to an empty list", () => {
    expect(nonEmptyOptions(opts, () => false).map((o) => o.value)).toEqual(["all", "Arunachal Pradesh", "x"]);
  });

  it("keeps the selected option even at 0, so it can be turned off", () => {
    expect(nonEmptyOptions(opts, (v) => v === "Sikkim").map((o) => o.value)).toContain("Sikkim");
  });
});
