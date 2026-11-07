/**
 * Trust panel for a rider-added place (P3.3): who added it, how many riders
 * have confirmed it, and a confirm button for everyone else.
 */
import { Link } from "react-router-dom";
import { BadgeCheck, Check, Users } from "lucide-react";
import { toast } from "sonner";
import { TrustBadge } from "@/components/design";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useConfirmPlace, useContributor, useMyConfirmation, type Place } from "@/hooks/usePlace";
import { CONFIRMATIONS_TO_VERIFY } from "@/lib/places";

const CommunityStatus = ({ place }: { place: Place }) => {
  const { user } = useAuth();
  const { data: contributor } = useContributor(place.added_by);
  const { data: confirmed = false } = useMyConfirmation(place.id, user?.id);
  const confirm = useConfirmPlace(place);

  const community = place.verification === "community";
  // Places added by the team (no added_by) need no panel.
  if (!place.added_by) return null;

  const who = contributor ?? "a TripWeave rider";
  const mine = user?.id === place.added_by;
  const left = Math.max(0, CONFIRMATIONS_TO_VERIFY - place.confirmations);

  if (!community) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <BadgeCheck className="h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
        Added by {who} and confirmed by riders who've been there.
      </p>
    );
  }

  const toggle = (next: boolean) =>
    confirm.mutate(
      { userId: user!.id, confirm: next },
      {
        onSuccess: () =>
          toast.success(next ? (left <= 1 ? "Confirmed. That makes it verified, thank you!" : "Thanks for confirming!") : "Confirmation taken back."),
        onError: (err) => toast.error((err as { message?: string }).message ?? "Couldn't save that. Please try again."),
      },
    );

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <TrustBadge status="community" />
          <p className="text-sm text-foreground">
            Added by {mine ? "you" : who}. Nobody from TripWeave has checked it yet.
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {place.confirmations} of {CONFIRMATIONS_TO_VERIFY} rider confirmations
            {left > 0 && ` · ${left} more to verify it`}
          </p>
        </div>
        <div className="shrink-0">
          {!user ? (
            <p className="text-sm text-muted-foreground">
              Been here?{" "}
              <Link to="/auth" className="font-medium text-primary hover:underline">
                Sign in
              </Link>{" "}
              to confirm it.
            </p>
          ) : mine ? (
            <p className="max-w-xs text-xs text-muted-foreground">Other riders who've been here can confirm it.</p>
          ) : confirmed ? (
            <Button variant="outline" size="sm" onClick={() => toggle(false)} disabled={confirm.isPending}>
              <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
              You confirmed it · Undo
            </Button>
          ) : (
            <Button size="sm" onClick={() => toggle(true)} disabled={confirm.isPending}>
              <BadgeCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
              I've been here, it's real
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CommunityStatus;
