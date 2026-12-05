/**
 * One tracked permit's status and the buttons that move it along
 * (applied → got it → start again). Used on the permit card itself and in the
 * "other permits you're tracking" list, so a permit is managed in one place.
 */
import { useState } from "react";
import { CalendarDays, Check, CheckCircle2, Clock, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { permitReminder, type PermitRecord, type PermitStatusValue, type usePermitTracker } from "@/hooks/usePermitTracker";
import { cn } from "@/lib/utils";
import { PERMIT_STATUS_STYLE, WARN_ICON } from "./needs";

export const PermitStatusPill = ({ status }: { status: PermitStatusValue }) => (
  <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", PERMIT_STATUS_STYLE[status].tint)}>
    {status === "received" && <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" />}
    {PERMIT_STATUS_STYLE[status].label}
  </span>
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
      {dates.length > 0 && <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground">{dates}</p>}

      {reminder && (
        <p className={cn("mt-2 flex items-start gap-1.5 text-xs font-medium", reminder.tone === "bad" ? "text-destructive" : "text-foreground")}>
          <TriangleAlert className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", reminder.tone !== "bad" && WARN_ICON)} aria-hidden="true" />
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
          <button
            type="button"
            className="ml-auto inline-flex min-h-11 items-center px-1 text-xs text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50 motion-reduce:transition-none"
            aria-label={`Stop tracking the ${p.state} permit`}
            disabled={busy}
            onClick={remove}
          >
            Stop tracking
          </button>
        </div>
      )}
    </div>
  );
};

export default PermitStatusControls;
