import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ signInWithIdToken: vi.fn(), track: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signInWithIdToken: m.signInWithIdToken } } }));
vi.mock("@/lib/telemetry/analytics", () => ({ track: m.track }));

import { googleClientId, isNewAccount, makeNonce, signInWithGoogleToken } from "@/lib/googleSignIn";

/** A fresh copy of the module: it remembers a loaded script. */
const freshLoader = async () => {
  vi.resetModules();
  return (await import("@/lib/googleSignIn")).loadGoogleIdentity;
};

/** A minimal window/document: appended scripts are kept so a test can fire onload/onerror. */
function fakeDom() {
  const scripts: Array<{ src: string; onload?: () => void; onerror?: () => void; remove: () => void }> = [];
  const win: { google?: unknown } = {};
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", {
    createElement: () => ({ remove: vi.fn() }),
    head: { appendChild: (s: (typeof scripts)[number]) => scripts.push(s) },
  });
  return { scripts, win };
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("makeNonce", () => {
  it("gives Google the SHA-256 of the raw nonce, and a new nonce each time", async () => {
    const a = await makeNonce();
    const b = await makeNonce();
    expect(a.hashed).toBe(createHash("sha256").update(a.raw).digest("hex"));
    expect(a.raw).toMatch(/^[0-9a-f]{64}$/);
    expect(a.raw).not.toBe(b.raw);
  });
});

describe("googleClientId", () => {
  it("is null when not configured, so the page uses the redirect flow", () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "  ");
    expect(googleClientId()).toBeNull();
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "123.apps.googleusercontent.com");
    expect(googleClientId()).toBe("123.apps.googleusercontent.com");
  });
});

describe("signInWithGoogleToken", () => {
  it("passes the token and the raw nonce to Supabase", async () => {
    m.signInWithIdToken.mockResolvedValueOnce({ error: null });
    await signInWithGoogleToken("tok", "raw");
    expect(m.signInWithIdToken).toHaveBeenCalledWith({ provider: "google", token: "tok", nonce: "raw" });
  });

  it("counts a first Google sign-in as a sign-up (RR3), not a returning one", async () => {
    m.signInWithIdToken.mockResolvedValueOnce({ data: { user: { created_at: new Date().toISOString() } }, error: null });
    await signInWithGoogleToken("tok", "raw");
    expect(m.track).toHaveBeenCalledWith("signup", { method: "google" });
    m.track.mockClear();
    m.signInWithIdToken.mockResolvedValueOnce({ data: { user: { created_at: "2026-01-01T00:00:00Z" } }, error: null });
    await signInWithGoogleToken("tok", "raw");
    expect(m.track).not.toHaveBeenCalled();
  });

  it("throws Supabase's error", async () => {
    m.signInWithIdToken.mockResolvedValueOnce({ error: new Error("Nonces mismatch") });
    await expect(signInWithGoogleToken("tok", "raw")).rejects.toThrow("Nonces mismatch");
  });
});

describe("isNewAccount", () => {
  const now = Date.parse("2026-12-20T12:00:00Z");
  it("is true only within two minutes of the account being made", () => {
    expect(isNewAccount("2026-12-20T11:59:30Z", now)).toBe(true);
    expect(isNewAccount("2026-12-20T11:57:00Z", now)).toBe(false);
    expect(isNewAccount(undefined, now)).toBe(false);
    expect(isNewAccount("junk", now)).toBe(false);
  });
});

describe("loadGoogleIdentity", () => {
  it("loads Google's script once and returns its API", async () => {
    const loadGoogleIdentity = await freshLoader();
    const { scripts, win } = fakeDom();
    const p1 = loadGoogleIdentity();
    const p2 = loadGoogleIdentity();
    expect(scripts).toHaveLength(1);
    expect(scripts[0].src).toBe("https://accounts.google.com/gsi/client");
    const api = { initialize: vi.fn() };
    win.google = { accounts: { id: api } };
    scripts[0].onload!();
    await expect(p1).resolves.toBe(api);
    await expect(p2).resolves.toBe(api);
    await expect(loadGoogleIdentity()).resolves.toBe(api);
  });

  it("rejects when blocked, and tries again next time", async () => {
    const loadGoogleIdentity = await freshLoader();
    const { scripts } = fakeDom();
    const p = loadGoogleIdentity();
    scripts[0].onerror!();
    await expect(p).rejects.toThrow("couldn't load");
    void loadGoogleIdentity().catch(() => {});
    expect(scripts).toHaveLength(2);
    scripts[1].onerror!();
  });

  it("rejects when it takes too long", async () => {
    const loadGoogleIdentity = await freshLoader();
    vi.useFakeTimers();
    fakeDom();
    const p = loadGoogleIdentity(1_000);
    vi.advanceTimersByTime(1_001);
    await expect(p).rejects.toThrow("too long");
  });
});
