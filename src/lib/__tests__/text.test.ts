import { describe, expect, it } from "vitest";
import { escapeHtml } from "@/lib/escapeHtml";
import { pdfSafe } from "@/lib/pdf/safeText";
import { escapeXml, gpxFilename } from "@/lib/route-intel/gpx";

describe("escapeHtml", () => {
  it("neutralises markup in user data", () => {
    expect(escapeHtml(`<img src=x onerror="alert('x')">`)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;",
    );
  });
  it("escapes & first so entities are not double-decoded", () => {
    expect(escapeHtml("&lt;")).toBe("&amp;lt;");
  });
  it("handles null, undefined and numbers", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
    expect(escapeHtml(42)).toBe("42");
  });
});

describe("pdfSafe", () => {
  it("replaces the rupee sign", () => {
    expect(pdfSafe("₹45,000")).toBe("Rs. 45,000");
    expect(pdfSafe("Raha ≈ ₹150")).toBe("Raha ~Rs. 150"); // RR3b toll estimates
  });
  it("drops emoji, including joined and keycap sequences", () => {
    expect(pdfSafe("📋 Trip Details")).toBe("Trip Details");
    expect(pdfSafe("Team 👨‍👩‍👧 ok")).not.toMatch(/[\u{1F000}-\u{1FAFF}‍]/u);
    expect(pdfSafe("Step 1️⃣")).toBe("Step 1");
  });
  it("maps dashes, quotes, ellipsis, bullets, arrows and nbsp to ASCII", () => {
    expect(pdfSafe("Kohima – Dzükou")).toBe("Kohima - Dzükou");
    expect(pdfSafe("“hi” ‘there’…")).toBe(`"hi" 'there'...`);
    expect(pdfSafe("• a → b")).toBe("- a -> b");
    expect(pdfSafe("a b")).toBe("a b");
  });
});

describe("gpx text helpers", () => {
  it("escapeXml escapes all five XML specials", () => {
    expect(escapeXml(`<a & 'b' "c">`)).toBe("&lt;a &amp; &apos;b&apos; &quot;c&quot;&gt;");
  });
  it("gpxFilename makes a safe ASCII slug", () => {
    expect(gpxFilename("Dzükou Valley: Day 1!")).toBe("dzukou-valley-day-1.gpx");
    expect(gpxFilename("   ")).toBe("ridgeloom-route.gpx");
    expect(gpxFilename("x".repeat(100))).toBe(`${"x".repeat(60)}.gpx`);
  });
});
