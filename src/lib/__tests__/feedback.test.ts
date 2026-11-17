import { describe, expect, it } from "vitest";
import { feedbackContext, feedbackHref, feedbackMailto, feedbackPage, kindLabel } from "@/lib/feedback";

describe("feedbackPage", () => {
  it("keeps an in-app path and drops the query and hash", () => {
    expect(feedbackPage("/plan?from=Guwahati&token=x#day-2")).toBe("/plan");
    expect(feedbackPage("/stays/abc")).toBe("/stays/abc");
  });
  it("drops anything that isn't an in-app path", () => {
    expect(feedbackPage(null)).toBeNull();
    expect(feedbackPage("")).toBeNull();
    expect(feedbackPage("https://evil.example/x")).toBeNull();
    expect(feedbackPage("//evil.example")).toBeNull();
    expect(feedbackPage("/\\evil")).toBeNull();
    expect(feedbackPage("/feedback")).toBeNull();
  });
  it("caps the length", () => {
    expect(feedbackPage("/" + "a".repeat(500))!.length).toBe(300);
  });
});

describe("feedbackContext", () => {
  it("names the platform and keeps a sane width", () => {
    expect(feedbackContext({ from: "/road", native: true, release: "abc123", width: 384.4 })).toEqual({
      page: "/road",
      platform: "android",
      app_release: "abc123",
      screen_width: 384,
    });
  });
  it("leaves out unknown values", () => {
    expect(feedbackContext({ from: undefined, native: false, release: "unknown", width: undefined })).toEqual({
      page: null,
      platform: "web",
      app_release: null,
      screen_width: null,
    });
    expect(feedbackContext({ from: "/", native: false, release: "", width: 50 }).screen_width).toBeNull();
  });
});

describe("feedbackMailto", () => {
  it("carries the message and context to the contact address", () => {
    const href = feedbackMailto("bug", "  Map is blank  ", {
      page: "/plan",
      platform: "web",
      app_release: "abc123",
      screen_width: 1280,
    });
    expect(href.startsWith("mailto:")).toBe(true);
    const body = decodeURIComponent(href.split("&body=")[1]);
    expect(body).toContain("Map is blank\n");
    expect(body).toContain("Page: /plan");
    expect(body).toContain("On: website (abc123)");
    expect(body).toContain("Screen width: 1280px");
    expect(decodeURIComponent(href.split("subject=")[1].split("&")[0])).toBe("Ridgeloom feedback: Something's broken");
  });
});

describe("feedbackHref and kindLabel", () => {
  it("links with the current page", () => {
    expect(feedbackHref("/stays")).toBe("/feedback?from=%2Fstays");
    expect(feedbackHref("/feedback")).toBe("/feedback");
  });
  it("labels kinds, with a fallback", () => {
    expect(kindLabel("info")).toBe("Wrong info");
    expect(kindLabel("weird")).toBe("Feedback");
  });
});
