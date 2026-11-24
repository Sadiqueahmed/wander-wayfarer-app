import { describe, expect, it } from "vitest";
import { needsTranslation } from "@/lib/community/postText";

describe("needsTranslation", () => {
  it("skips English and empty posts", () => {
    expect(needsTranslation("Road to Tawang is clear past Sela, carry chains.")).toBe(false);
    expect(needsTranslation("")).toBe(false);
    expect(needsTranslation(null)).toBe(false);
    expect(needsTranslation("🏍️ 120 km ✅")).toBe(false);
  });

  it("skips romanised Hindi or Assamese", () => {
    expect(needsTranslation("Rasta bhal ase, Dawki ke jaabo")).toBe(false);
  });

  it("offers it for Assamese, Bengali and Hindi script", () => {
    expect(needsTranslation("চেলা পাছত বৰফ পৰিছে, সাৱধানে যাব")).toBe(true);
    expect(needsTranslation("सेला पास पर बर्फ है, ध्यान से चलें")).toBe(true);
  });

  it("ignores one local word in an English post", () => {
    expect(needsTranslation("Great ride to Majuli today, the ferry was on time. বঢ়িয়া!")).toBe(false);
  });

  it("offers it for a mostly local post with English place names", () => {
    expect(needsTranslation("Tawang ৰ পথ আজি বন্ধ, Sela ত বৰফ পৰিছে")).toBe(true);
  });
});
