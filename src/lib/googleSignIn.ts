/**
 * "Sign in with Google" on our own page (Google Identity Services), so
 * Google's consent screen names Ridgeloom's site, not the Supabase project
 * address (`<ref>.supabase.co`) that the redirect flow goes through.
 *
 * Google gives the page an ID token; Supabase checks it (`signInWithIdToken`)
 * and starts the session. A nonce ties the token to this page: Google gets its
 * SHA-256, Supabase gets the raw value and checks they match.
 *
 * Needs `VITE_GOOGLE_CLIENT_ID` (the web OAuth client already set in Supabase →
 * Auth → Google) and the site listed as an authorised JavaScript origin on it.
 * Without the client ID, or if Google's script can't load, the page falls back
 * to the old redirect flow.
 */
import { supabase } from "@/integrations/supabase/client";
import { track } from "@/lib/telemetry/analytics";

/** True when the account was made just now (a first Google sign-in is a sign-up). */
export function isNewAccount(createdAt: string | undefined, now = Date.now()): boolean {
  if (!createdAt) return false;
  const t = Date.parse(createdAt);
  return Number.isFinite(t) && now - t >= -60_000 && now - t < 2 * 60_000;
}

const GSI_SRC = "https://accounts.google.com/gsi/client";

export interface GoogleCredentialResponse {
  credential: string;
}

export interface GoogleButtonOptions {
  type?: "standard" | "icon";
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  text?: "signin_with" | "signup_with" | "continue_with" | "signin";
  shape?: "rectangular" | "pill" | "circle" | "square";
  logo_alignment?: "left" | "center";
  width?: number;
}

export interface GoogleIdentity {
  initialize(config: {
    client_id: string;
    callback: (r: GoogleCredentialResponse) => void;
    nonce?: string;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_button?: boolean;
  }): void;
  renderButton(parent: HTMLElement, options: GoogleButtonOptions): void;
  cancel(): void;
}

type GoogleWindow = Window & { google?: { accounts?: { id?: GoogleIdentity } } };

/** The web OAuth client ID, or null when it isn't configured (then use the redirect flow). */
export const googleClientId = (): string | null => {
  const id = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  return id ? id : null;
};

let loading: Promise<GoogleIdentity> | null = null;

/** Loads Google's script once. Rejects if it's blocked or slow (an ad blocker, no network). */
export function loadGoogleIdentity(timeoutMs = 8_000): Promise<GoogleIdentity> {
  const w = window as GoogleWindow;
  if (w.google?.accounts?.id) return Promise.resolve(w.google.accounts.id);
  if (loading) return loading;
  loading = new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GSI_SRC;
    script.async = true;
    script.defer = true;
    const timer = setTimeout(() => fail(new Error("Google sign-in took too long to load")), timeoutMs);
    const fail = (e: Error) => {
      clearTimeout(timer);
      loading = null;
      script.remove();
      reject(e);
    };
    script.onload = () => {
      clearTimeout(timer);
      const id = (window as GoogleWindow).google?.accounts?.id;
      if (id) resolve(id);
      else fail(new Error("Google sign-in didn't start"));
    };
    script.onerror = () => fail(new Error("Google sign-in couldn't load"));
    document.head.appendChild(script);
  });
  return loading;
}

const toHex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

/** A fresh nonce: `raw` goes to Supabase, `hashed` (SHA-256, hex) to Google. */
export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const raw = toHex(bytes.buffer); // always 64 chars
  const hashed = toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)));
  return { raw, hashed };
}

/** Exchanges Google's ID token for a Supabase session. Throws Supabase's error. */
export async function signInWithGoogleToken(token: string, rawNonce: string): Promise<void> {
  const { data, error } = await supabase.auth.signInWithIdToken({ provider: "google", token, nonce: rawNonce });
  if (error) throw error;
  if (isNewAccount(data?.user?.created_at)) track("signup", { method: "google" });
}
