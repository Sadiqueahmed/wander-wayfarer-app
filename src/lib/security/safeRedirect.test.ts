import { describe, expect, it } from "vitest";
import { safeRedirect } from "./safeRedirect";

describe("safeRedirect", () => {
  it("keeps in-site paths, with query and hash", () => {
    expect(safeRedirect("/road/ride")).toBe("/road/ride");
    expect(safeRedirect("/trips?tab=saved")).toBe("/trips?tab=saved");
    expect(safeRedirect("/road#help-nearby")).toBe("/road#help-nearby");
    expect(safeRedirect("/explore?next=//elsewhere")).toBe("/explore?next=//elsewhere");
  });

  it("keeps encoded paths as paths", () => {
    expect(safeRedirect("/%2F%2Fevil.com")).toBe("/%2F%2Fevil.com");
  });

  it("falls back when there is nothing", () => {
    expect(safeRedirect(null)).toBe("/");
    expect(safeRedirect(undefined)).toBe("/");
    expect(safeRedirect("")).toBe("/");
  });

  it.each([
    "https://evil.com",
    "http://evil.com/road",
    "javascript:alert(1)",
    "evil.com",
    "//evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "/ /evil.com",
    "/road\\..\\..",
  ])("rejects %j", (raw) => {
    expect(safeRedirect(raw)).toBe("/");
  });

  it("uses the given fallback", () => {
    expect(safeRedirect("//evil.com", "/me")).toBe("/me");
  });
});
