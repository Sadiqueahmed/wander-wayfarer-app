import { useState } from "react";
import { CalendarDays, CheckCircle2, Clock, Plus, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/design";
import { PERMIT_DATA } from "@/data/permits";
import { permitReminder, usePermitTracker, type PermitRecord, type PermitStatusValue } from "@/hooks/usePermitTracker";
import { cn } from "@/lib/utils";

const STATUS: Record<PermitStatusValue, { label: string; className: string }> = {
  not_applied: { label: "Not applied", className: "bg-muted text-muted-foreground" },
  applied: { label: "Applied", className: "bg-brand/15 text-primary" },
  received: { label: "Got it", className: "bg-safe/15 text-safe" },
  expired: { label: "Expired", className: "bg-destructive/15 text-destructive" },
};

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** States a permit can be tracked for: those where Indian visitors need one somewhere. */
const TRACKABLE = Object.keys(PERMIT_DATA);

const permitName = (state: string) => PERMIT_DATA[state]?.permitType.split(" (")[0] ?? "Permit";

const Row = ({ p, tracker }: { p: PermitRecord; tracker: ReturnType<typeof usePermitTracker> }) => {
  const [askExpiry, setAskExpiry] = useState(false);
  const [expiry, setExpiry] = useState("");
  const reminder = permitReminder(p);
  const busy = tracker.setStatus.isPending || tracker.remove.isPending;

  const set = (status: PermitStatusValue, exp?: string) =>
    tracker.setStatus.mutate({ id: p.id, status, expiry: exp }, { onError: () => toast.error("Couldn't update that permit. Try again.") });

  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{p.state}</p>
          <p className="text-xs text-muted-foreground">{permitName(p.state)}</p>
        </div>
        <div className="flex items-center gap-1">
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", STATUS[p.status].className)}>{STATUS[p.status].label}</span>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-muted-foreground hover:text-destructive"
            aria-label={`Stop tracking the ${p.state} permit`}
            disabled={busy}
            onClick={() => tracker.remove.mutate(p.id)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {p.trip_date && (
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3 w-3" aria-hidden="true" />
            Trip {shortDate(p.trip_date)}
          </span>
        )}
        {p.applied_date && <span>Applied {shortDate(p.applied_date)}</span>}
        {p.expiry_date && <span>Valid until {shortDate(p.expiry_date)}</span>}
      </p>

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
            <Input id={`exp-${p.id}`} type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className="h-9 w-44" />
          </div>
          <Button size="sm" disabled={busy} onClick={() => { set("received", expiry); setAskExpiry(false); }}>
            Save
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAskExpiry(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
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
        </div>
      )}
    </li>
  );
};

interface Props {
  userId: string;
}

/** The rider's own permit checklist: what they've applied for, got, and when it runs out. */
const PermitTracker = ({ userId }: Props) => {
  const tracker = usePermitTracker(userId);
  const [adding, setAdding] = useState(false);
  const [state, setState] = useState(TRACKABLE[0]);
  const [tripDate, setTripDate] = useState("");
  const tracked = new Set(tracker.permits.map((p) => p.state));

  const add = () => {
    if (tracked.has(state)) {
      toast.info(`You're already tracking ${state}.`);
      return;
    }
    tracker.add.mutate(
      { state, tripDate },
      {
        onSuccess: () => {
          setAdding(false);
          setTripDate("");
        },
        onError: () => toast.error("Couldn't add that permit. Try again."),
      },
    );
  };

  return (
    <div className="space-y-3">
      {tracker.permits.length === 0 && !tracker.loading && !adding && (
        <EmptyState
          compact
          icon={ShieldCheck}
          title="No permits tracked yet"
          description="Add the permits for your trip and tick them off as you apply. We'll flag any that aren't sorted a week before you go."
          action={{ label: "Track a permit", onClick: () => setAdding(true) }}
        />
      )}

      {tracker.permits.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {tracker.permits.map((p) => (
            <Row key={p.id} p={p} tracker={tracker} />
          ))}
        </ul>
      )}

      {adding ? (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4">
          <div className="space-y-1">
            <Label htmlFor="track-state" className="text-xs">
              State
            </Label>
            <select
              id="track-state"
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              {TRACKABLE.map((s) => (
                <option key={s} value={s} disabled={tracked.has(s)}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="track-date" className="text-xs">
              Trip starts (optional)
            </Label>
            <Input id="track-date" type="date" value={tripDate} onChange={(e) => setTripDate(e.target.value)} className="h-9 w-44" />
          </div>
          <Button size="sm" onClick={add} disabled={tracker.add.isPending}>
            Add
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        tracker.permits.length > 0 &&
        tracked.size < TRACKABLE.length && (
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Track another permit
          </Button>
        )
      )}
    </div>
  );
};

export default PermitTracker;
