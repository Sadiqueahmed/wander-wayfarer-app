/**
 * Google's own "Continue with Google" button (see lib/googleSignIn.ts). While
 * Google's script loads, or if it can't, our own button is shown and uses the
 * old redirect flow (`onFallback`), so sign-in always works.
 */
import { useEffect, useRef, useState } from "react";
import { Chrome, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { googleClientId, loadGoogleIdentity, makeNonce, signInWithGoogleToken } from "@/lib/googleSignIn";

interface Props {
  text: "signin_with" | "signup_with" | "continue_with";
  /** The redirect flow, for when Google's button can't be shown. */
  onFallback: () => void;
  onError: (message: string) => void;
}

const GoogleSignInButton = ({ text, onFallback, onError }: Props) => {
  const slot = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "fallback">(() => (googleClientId() ? "loading" : "fallback"));
  const [busy, setBusy] = useState(false);
  const errorRef = useRef(onError);
  errorRef.current = onError;

  useEffect(() => {
    const clientId = googleClientId();
    if (!clientId) return;
    let cancelled = false;
    void (async () => {
      try {
        const [google, nonce] = await Promise.all([loadGoogleIdentity(), makeNonce()]);
        if (cancelled || !slot.current) return;
        google.initialize({
          client_id: clientId,
          nonce: nonce.hashed,
          use_fedcm_for_button: true,
          callback: async ({ credential }) => {
            setBusy(true);
            try {
              // The session change signs the rider in; AuthPage then follows ?redirect=.
              await signInWithGoogleToken(credential, nonce.raw);
            } catch (e) {
              errorRef.current((e as Error)?.message || "Could not sign in with Google.");
            } finally {
              setBusy(false);
            }
          },
        });
        // Google's button takes a fixed width (200–400 px): match the card.
        const width = Math.round(Math.min(400, Math.max(200, slot.current.offsetWidth || 320)));
        google.renderButton(slot.current, { type: "standard", theme: "outline", size: "large", text, shape: "pill", logo_alignment: "center", width });
        setState("ready");
      } catch {
        if (!cancelled) setState("fallback");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [text]);

  return (
    <div className="relative w-full">
      {/* Google draws its button in here once it's ready. */}
      <div ref={slot} className={state === "ready" ? "flex h-11 w-full items-center justify-center" : "h-0 w-full overflow-hidden"} />
      {state !== "ready" && (
        <Button
          type="button"
          variant="outline"
          onClick={onFallback}
          disabled={state === "loading"}
          className="h-11 w-full rounded-xl transition-all hover:bg-muted/50"
        >
          {state === "loading" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Chrome className="mr-2 h-4 w-4" />}
          Google
        </Button>
      )}
      {busy && (
        <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-card/80" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-label="Signing in" />
        </div>
      )}
    </div>
  );
};

export default GoogleSignInButton;
