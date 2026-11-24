import { describe, expect, it } from "vitest";
import { isIosDevice, pushPromptState, type PushPromptInput } from "@/lib/pushPrompt";

const web = (over: Partial<PushPromptInput> = {}): PushPromptInput => ({
  signedIn: true,
  native: false,
  permission: "default",
  pushSupported: true,
  isIos: false,
  standalone: false,
  dismissed: false,
  ...over,
});

describe("pushPromptState", () => {
  it("asks a signed-in rider who hasn't decided", () => {
    expect(pushPromptState(web())).toBe("ask");
  });

  it("hides once on, blocked or dismissed, and for guests", () => {
    expect(pushPromptState(web({ permission: "granted" }))).toBe("hidden");
    expect(pushPromptState(web({ permission: "denied" }))).toBe("hidden");
    expect(pushPromptState(web({ dismissed: true }))).toBe("hidden");
    expect(pushPromptState(web({ signedIn: false }))).toBe("hidden");
  });

  it("hides when the browser can't push", () => {
    expect(pushPromptState(web({ pushSupported: false }))).toBe("hidden");
    expect(pushPromptState(web({ permission: null }))).toBe("hidden");
  });

  it("tells iPhone Safari to add the site to the Home Screen first", () => {
    expect(pushPromptState(web({ isIos: true, pushSupported: false, permission: null }))).toBe("ios-home-screen");
    expect(pushPromptState(web({ isIos: true, standalone: true }))).toBe("ask");
    expect(pushPromptState(web({ isIos: true, standalone: true, permission: "granted" }))).toBe("hidden");
  });

  it("asks in the app until the phone allows it", () => {
    expect(pushPromptState(web({ native: true, pushSupported: false, permission: "default" }))).toBe("ask");
    expect(pushPromptState(web({ native: true, permission: "granted" }))).toBe("hidden");
  });
});

describe("isIosDevice", () => {
  it("spots iPhones and iPads, including iPadOS desktop mode", () => {
    expect(isIosDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
    expect(isIosDevice("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe(false);
  });
});
