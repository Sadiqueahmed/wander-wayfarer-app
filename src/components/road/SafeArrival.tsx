/**
 * Safe arrival in Ride Mode (R1.57c):
 * - ArrivalNudge: at the destination, "You're at Shillong. Arrived safe?",
 *   one tap, or "Not yet" (hidden for this ride).
 * - RideSummaryCard: after the ride, what it was (time, km, check-ins) and
 *   one tap to text or share home that you've arrived (SMS gets through
 *   where data doesn't).
 */
import { useEffect, useState } from "react";
import { CheckCircle2, Flag, Loader2, MessageSquareText, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LiveRide } from "@/hooks/useLiveRide";
import { clearRideSummary, useFinishRide } from "@/hooks/useSafeArrival";
import { buzz } from "@/lib/native/haptics";
import { isNative } from "@/lib/native/platform";
import type { Fix } from "@/lib/ride";
import { arrivalTarget, arrivedMessage, arrivedSmsHref, isNear, summaryFacts, summaryHeadline, type RideSummary } from "@/lib/safeArrival";

const NOT_YET_KEY = "tw-arrival-not-yet";

const notYetFor = () => {
  try {
    return sessionStorage.getItem(NOT_YET_KEY);
  } catch {
    return null;
  }
};

export const ArrivalNudge = ({ ride, isOwner, iArrived, fix }: { ride: LiveRide; isOwner: boolean; iArrived: boolean; fix: Fix | null }) => {
  const target = arrivalTarget(ride);
  const near = isNear(fix, target);
  const [dismissed, setDismissed] = useState(() => notYetFor() === ride.id);
  const finish = useFinishRide(ride, isOwner);
  const show = near && !iArrived && !dismissed;

  // One buzz when it first shows, so a rider who's parking notices it.
  useEffect(() => {
    if (show) buzz("alert");
  }, [show]);

  if (!show || !target) return null;
  return (
    <section role="status" aria-label="Arrived?" className="space-y-3 rounded-3xl border border-forest/40 bg-forest/10 p-4" data-testid="arrival-nudge">
      <p className="flex items-start gap-2 text-lg font-semibold text-foreground">
        <Flag className="mt-1 h-5 w-5 shrink-0 text-forest" aria-hidden="true" />
        <span className="min-w-0 break-words">You're at {target.name}. Arrived safe?</span>
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-12 text-base"
          onClick={() => {
            try {
              sessionStorage.setItem(NOT_YET_KEY, ride.id);
            } catch {
              /* hides until the screen closes */
            }
            setDismissed(true);
          }}
        >
          Not yet
        </Button>
        <Button
          type="button"
          className="h-12 flex-1 bg-forest text-base text-white hover:bg-forest/90"
          disabled={finish.busy}
          onClick={() => finish.arriveSafe(target.name)}
        >
          {finish.busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
          I've arrived safe
        </Button>
      </div>
    </section>
  );
};

const shareHome = async (s: RideSummary) => {
  const text = arrivedMessage(s);
  try {
    if (isNative()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title: "Arrived safe", text, dialogTitle: "Tell home" });
    } else if (navigator.share) {
      await navigator.share({ title: "Arrived safe", text });
    }
  } catch {
    /* closed the share sheet */
  }
};

export const RideSummaryCard = ({ summary }: { summary: RideSummary }) => {
  const facts = summaryFacts(summary);
  const canShare = isNative() || (typeof navigator !== "undefined" && "share" in navigator);
  return (
    <section aria-label="Your ride" className="ride-card space-y-3 rounded-3xl p-4 sm:p-5" data-testid="ride-summary">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="flex items-start gap-2 font-display text-2xl leading-tight text-foreground">
            {summary.arrived && <CheckCircle2 className="mt-1 h-6 w-6 shrink-0 text-forest" aria-hidden="true" />}
            <span className="min-w-0 break-words">{summaryHeadline(summary)}</span>
          </h2>
          <p className="mt-1 break-words text-sm text-muted-foreground">{summary.title}</p>
        </div>
        <button
          type="button"
          onClick={clearRideSummary}
          className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          aria-label="Done, hide the ride summary"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {facts.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {facts.map((f) => (
            <li key={f} className="rounded-full bg-muted px-3 py-1.5 text-base font-medium text-foreground">
              {f}
            </li>
          ))}
        </ul>
      )}

      {summary.arrived && (
        <div className="space-y-1.5">
          <div className="flex gap-2">
            <Button asChild variant="outline" className="h-12 flex-1 text-base">
              <a href={arrivedSmsHref(summary)}>
                <MessageSquareText className="h-5 w-5" aria-hidden="true" />
                Text home
              </a>
            </Button>
            {canShare && (
              <Button type="button" variant="outline" className="h-12 flex-1 text-base" onClick={() => void shareHome(summary)}>
                <Share2 className="h-5 w-5" aria-hidden="true" />
                Share
              </Button>
            )}
          </div>
          <p className="break-words text-xs text-muted-foreground">"{arrivedMessage(summary)}"</p>
        </div>
      )}
      {summary.km === null && <p className="text-xs text-muted-foreground">Km ridden shows when this phone follows the whole ride.</p>}
    </section>
  );
};
