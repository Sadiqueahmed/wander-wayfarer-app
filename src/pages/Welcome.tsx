/**
 * The Android app's launch screen while signed out (P11.8 B1, mockup
 * 01-launch): one screen instead of the old three swipe cards. A photo, the
 * mark, one line, then sign in or create an account. The app asks for an
 * account first (B1b): NativeAppShell sends every signed-out screen here,
 * except legal pages and Road, so emergency numbers stay one tap away.
 *
 * Google sign-in isn't here yet: Google blocks it inside the app's WebView.
 * Native Google sign-in comes next; its button then goes above email.
 */
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Mail, Phone, UserPlus } from "lucide-react";
import SEO from "@/components/SEO";
import { safeRedirect } from "@/lib/security/safeRedirect";
import markCream from "@/assets/brand/mark-cream.svg";

const Welcome = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // The screen the rider was heading to (a shared link, say), after sign-in.
  const redirect = encodeURIComponent(safeRedirect(params.get("redirect")));

  const go = (to: string) => navigate(to, { replace: true });

  const btn = "flex h-14 w-full items-center justify-center gap-3 rounded-2xl text-base font-semibold transition-transform active:scale-[0.98]";

  return (
    <div className="relative flex min-h-[100dvh] flex-col justify-end overflow-hidden bg-background">
      <SEO title="Welcome — Ridgeloom" description="Ride the Northeast, together. Routes, permits and fuel stops in one plan." noindex />

      {/* The photo fills the top two thirds and fades into the canvas, as on the mockup. */}
      <div className="absolute inset-x-0 top-0 h-[66dvh] overflow-hidden" aria-hidden="true">
        <img
          src="/images/biker_himalayas.webp"
          width={1376}
          height={768}
          alt=""
          className="h-full w-full scale-[1.06] object-cover"
          decoding="async"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--background)/0.4)_0%,transparent_22%,transparent_42%,hsl(var(--background)/0.85)_78%,hsl(var(--background))_94%)]" />
      </div>

      <div className="relative px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2.5">
          <img src={markCream} alt="" width={40} height={31} className="h-[31px] w-10" />
          <span className="font-brand text-[1.375rem] text-foreground">ridgeloom</span>
        </div>
        <h1 className="mt-5 font-display text-[2.25rem] leading-[1.04] tracking-[-0.04em] text-foreground [text-shadow:0_2px_16px_hsl(var(--background)/0.55)]">
          Ride the Northeast, together.
        </h1>
        <p className="mt-3 max-w-[30ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
          Routes, permits and fuel stops in one plan. SOS goes to your group first.
        </p>

        <div className="mt-7 flex flex-col gap-2.5">
          <button type="button" onClick={() => go(`/auth?redirect=${redirect}`)} className={`${btn} bg-foreground text-background`}>
            <Mail className="h-5 w-5" aria-hidden="true" />
            Sign in with email
          </button>
          <button
            type="button"
            onClick={() => go(`/auth?tab=signup&redirect=${redirect}`)}
            className={`${btn} border border-border bg-card text-foreground`}
          >
            <UserPlus className="h-5 w-5" aria-hidden="true" />
            Create an account
          </button>
          <Link to="/road" className="flex h-12 items-center justify-center gap-2 text-[0.9375rem] font-semibold text-foreground">
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span className="border-b border-foreground/35 pb-px">Emergency numbers</span>
          </Link>
          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            By continuing you agree to the{" "}
            <Link to="/terms" className="underline underline-offset-2">
              Terms
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="underline underline-offset-2">
              Privacy policy
            </Link>
            . Riders 18+.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Welcome;
