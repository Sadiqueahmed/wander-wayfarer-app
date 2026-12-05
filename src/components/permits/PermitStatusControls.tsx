/**
 * One tracked permit's status and the buttons that move it along
 * (applied → got it → start again). Used on the permit card itself and in the
 * "other permits you're tracking" list, so a permit is managed in one place.
 */
import { useState } from "react";
import { CalendarDays, CheckCircle2, Clock, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { permitReminder, type PermitRecord, type PermitStatusValue, type usePermitTracker } from "@/hooks/usePermitTracker";
import { cn } from "@/lib/utils";

const PERMIT_STATUS: Record<PermitStatusValue, { label: string; className: string }> = {
  not_applied: { label: "Not applied", className: "bg-muted text-muted-foreground" },
  applied: { label: "Applied", className: "bg-brand/15 text-primary" },
  received: { label: "Got it", className: "bg-safe/15 text-safe" },
  expired: { label: "Expired", className: "bg-destructive/15 text-destructive" },
};

export const PermitStatusPill = ({ status }: { status: PermitStatusValue }) => (
  <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", PERMIT_STATUS[status].className)}>{PERMIT_STATUS[status].label}</span>
);

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

interface Props {
  p: PermitRecord;
  tracker: ReturnType<typeof usePermitTracker>;
}

const PermitStatusControls = ({ p, tracker }: Props) => {
  const [askExpiry, setAskExpiry] = useState(false);
  const [expiry, setExpiry] = useState("");
  const reminder = permitReminder(p);
  const busy = tracker.setStatus.isPending || tracker.remove.isPending;

  const set = (status: PermitStatusValue, exp?: string) =>
    tracker.setStatus.mutate({ id: p.id, status, expiry: exp }, { onError: () => toast.error("Couldn't update that permit. Try again.") });

  const remove = () =>
    tracker.remove.mutate(p.id, { onError: () => toast.error("Couldn't stop tracking that permit. Try again.") });

  const dates = [
    p.trip_date && (
      <span key="trip" className="inline-flex items-center gap-1">
        <CalendarDays className="h-3 w-3" aria-hidden="true" />
        Trip {shortDate(p.trip_date)}
      </span>
    ),
    p.applied_date && <span key="applied">Applied {shortDate(p.applied_date)}</span>,
    p.expiry_date && <span key="expiry">Valid until {shortDate(p.expiry_date)}</span>,
  ].filter(Boolean);

  return (
    <div>
      {dates.length > 0 && <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{dates}</p>}

      {reminder && (
        <p className={cn("mt-2 flex items-start gap-1.5 text-xs font-medium", reminder.tone === "bad" ? "text-destructive" : "text-primary")}>
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {reminder.text}
        </p>
      )}

      {askExpiry ? (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor={`exp-${p.id}`} className="text-xs">
              Valid until (as printed on the permit)
            </Label>
            <Input id={`exp-${p.id}`} type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className="h-10 w-44" />
          </div>
          <Button
            size="sm"
            disabled={busy}
            onClick={() => {
              set("received", expiry);
              setAskExpiry(false);
            }}
          >
            Save
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAskExpiry(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {p.status === "not_applied" && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => set("applied")}>
              <Clock className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              I've applied
            </Button>
          )}
          {(p.status === "not_applied" || p.status === "applied") && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setAskExpiry(true)}>
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              I've got it
            </Button>
          )}
          {(p.status === "received" || p.status === "expired") && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => set("not_applied")}>
              Start again
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="text-muted-foreground hover:text-destructive"
            aria-label={`Stop tracking the ${p.state} permit`}
            disabled={busy}
            onClick={remove}
          >
            <X className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Stop tracking
          </Button>
        </div>
      )}
    </div>
  );
};

export default PermitStatusControls;
