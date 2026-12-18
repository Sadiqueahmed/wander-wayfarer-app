import { describe, expect, it } from "vitest";
import { isOpenSignedOut, welcomeUrl } from "./signInGate";

describe("signInGate", () => {
  it("keeps sign-in, legal and emergency screens open", () => {
    for (const p of ["/welcome", "/auth", "/reset-password", "/terms", "/privacy", "/delete-account", "/offline", "/road"]) {
      expect(isOpenSignedOut(p)).toBe(true);
    }
  });

  it("gates everything else, including Ride Mode", () => {
    for (const p of ["/", "/explore", "/place/x", "/road/ride", "/road/help/add", "/ride/join/ABC", "/roadside", "/welcomex"]) {
      expect(isOpenSignedOut(p)).toBe(false);
    }
  });

  it("keeps the asked-for screen as the redirect", () => {
    expect(welcomeUrl("/", "")).toBe("/welcome");
    expect(welcomeUrl("/ride/join/ABC", "")).toBe("/welcome?redirect=%2Fride%2Fjoin%2FABC");
    expect(welcomeUrl("/trips", "?tab=saved")).toBe("/welcome?redirect=%2Ftrips%3Ftab%3Dsaved");
  });
});
