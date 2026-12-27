/**
 * The top of the app trip page (trip system T2a, v3 board 1): Ready N of M,
 * the one job to do next with its buttons, and the rest as a checklist.
 * Jobs come from src/lib/trips/tripJobs.ts: only what the saved data knows.
 */
import { Link } from "react-router-dom";
import { BedDouble, Check, FileCheck2, Map as MapIcon, Navigation, WifiOff } from "lucide-react";
import { toast } from "sonner";
import type { Trip } from "@/types";
import { Button } from "@/components/ui/button";
import { permitsByState, usePermitTracker } from "@/hooks/usePermitTracker";
import { useMyProfile } from "@/hooks/useMyProfile";
import { PERMIT_DATA, permitsLink } from "@/data/permits";
import { tripDetailsFor } from "@/lib/permitFit";
import { addDays, dueText, isLater, isOverdue, laterUntil, leftToGo, nextJob, permitShort, shortDay, tripJobs, tripPermitStates, type TripJob } from "@/lib/trips/tripJobs";
import { useJobLater } from "@/lib/trips/jobLater";
import { localDay } from "@/lib/trips/tripStage";
import { cn } from "@/lib/utils";

const ICON = { plan: MapIcon, permit: FileCheck2, nights: BedDouble, offline: WifiOff, ride: Navigation } as const;

interface Props {
  trip: Trip;
  savedOffline: boolean;
  onStartRide: () => void;
}

const TripReady = ({ trip, savedOffline, onStartRide }: Props) => {
  const { user } = useMyProfile();
  const { permits, add, setStatus } = usePermitTracker(user?.id);
  const states = tripPermitStates(trip);
  const byState = permitsByState(permits, trip.id);

  const jobs = tripJobs(
    trip,
    {
      permits: states.map((state) => ({ state, label: permitShort(PERMIT_DATA[state]?.permitType), status: byState.get(state)?.status ?? null })),
      savedOffline,
    },
  );
  const { later, set: setLater } = useJobLater(trip.id);
  const next = nextJob(jobs, undefined, later);
  const nextLater = next ? laterUntil(next, trip.start_date) : null;
  /** "back tomorrow", "back on 31 Jan" */
  const backOn = (d: string) => (d === addDays(localDay(), 1) ? "back tomorrow" : `back on ${shortDay(d)}`);
  const putOff = (j: TripJob, until: string) => {
    setLater(j.id, until);
    toast(`${j.title} is ${backOn(until)}`, {
      description: "Still on your list: Ready doesn't count it till it's done.",
      action: { label: "Undo", onClick: () => setLater(j.id, null) },
    });
  };
  const late = next ? isOverdue(next.due) : false;
  const done = jobs.filter((j) => j.done).length;
  const rest = jobs.filter((j) => j !== next);
  const planLink = `/plan?trip=${trip.id}`;
  const permitHelp = (state: string) =>
    permitsLink([state], undefined, "check", tripDetailsFor({
      startDate: trip.start_date,
      endDate: trip.end_date,
      travelers: trip.travelers,
      plannedDays: trip.trip_data?.dayPlans?.length,
      id: trip.id,
    }));

  const gotPermit = (state: string) => {
    const rec = byState.get(state);
    const onError = () => toast.error("Couldn't save that. Try again.");
    if (rec) setStatus.mutate({ id: rec.id, status: "received" }, { onError });
    else
      add.mutate(
        { state, tripDate: trip.start_date ?? undefined, tripId: trip.id },
        { onError, onSuccess: () => toast.success("Tracked. Mark it got once the PDF comes.") },
      );
  };

  /** The Next card's buttons: one main action, at most one second. */
  const actions = (j: TripJob) => {
    // Never wider than the card: the main button shrinks (and truncates), the second keeps its size.
    const main = "h-12 min-w-0 flex-1 rounded-2xl px-4 text-[0.95rem] font-bold [&>*]:truncate";
    const second = "h-12 shrink-0 rounded-2xl px-4 text-[0.95rem] font-semibold";
    switch (j.kind) {
      case "plan":
        return (
          <Button asChild className={main}>
            <Link to={planLink}>Finish in Plan</Link>
          </Button>
        );
      case "permit": {
        const tracked = byState.has(j.state!);
        return (
          <>
            <Button asChild className={main}>
              <Link to={permitHelp(j.state!)}>How to apply</Link>
            </Button>
            <Button variant="outline" className={second} disabled={add.isPending || setStatus.isPending} onClick={() => gotPermit(j.state!)}>
              {tracked ? "I have it" : "Track it"}
            </Button>
          </>
        );
      }
      case "nights":
        if (j.pickHalt)
          return (
            <Button asChild className={main}>
              <Link to={planLink}>
                <span>Pick in Plan</span>
              </Link>
            </Button>
          );
        return (
          <>
            <Button asChild className={main}>
              <Link to={j.town ? `/stays?q=${encodeURIComponent(j.town)}` : "/stays"}>
                <span>{j.town && j.town.length <= 14 ? `Stays in ${j.town}` : "Find stays"}</span>
              </Link>
            </Button>
            <Button asChild variant="outline" className={second}>
              <Link to={planLink}>Edit days</Link>
            </Button>
          </>
        );
      case "offline":
        return (
          <Button asChild className={main}>
            <Link to={planLink}>Save it in Plan</Link>
          </Button>
        );
      case "ride":
        return (
          <Button className={main} onClick={onStartRide}>
            Start ride
          </Button>
        );
    }
  };

  return (
    <section aria-label="How ready you are" className="space-y-4" data-testid="trip-ready">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[1.375rem] leading-none">
            Ready{" "}
            <span className="tabular-nums text-safe">
              {done} of {jobs.length}
            </span>
          </h2>
          <p className="truncate text-[0.8125rem] text-muted-foreground">{leftToGo(jobs)}</p>
        </div>
        <ol className="mt-3 flex gap-1.5" aria-hidden="true">
          {jobs.map((j) => (
            <li
              key={j.id}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                j.done ? "bg-safe" : j === next ? "bg-primary [background-image:repeating-linear-gradient(-45deg,transparent_0_3px,rgba(0,0,0,0.28)_3px_6px)]" : "bg-muted",
              )}
            />
          ))}
        </ol>
      </div>

      {next && (
        <div className="rounded-[20px] border border-primary/60 bg-card p-4" data-testid="trip-next">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="font-bold uppercase tracking-[0.09em] text-primary">Next{!late && next.due ? ` · by ${shortDay(next.due)}` : ""}</span>
            {dueText(next.due) && (
              <span className={cn("tabular-nums", late ? "font-semibold text-primary" : "text-muted-foreground")}>{dueText(next.due)}</span>
            )}
          </div>
          <h3 className="mt-1.5 text-[1.125rem] font-semibold leading-snug [overflow-wrap:anywhere]">{next.title}</h3>
          <p className="mt-1 text-[0.875rem] leading-relaxed text-muted-foreground">{next.why}</p>
          <div className="mt-3.5 flex gap-2.5">{actions(next)}</div>
          {/* Later: off the Next card till its day, never past it, and still not done. */}
          {nextLater && (
            <button
              type="button"
              onClick={() => putOff(next, nextLater)}
              className="-mb-2 mt-1.5 flex min-h-11 w-full items-center justify-center text-[0.875rem] font-semibold text-muted-foreground"
            >
              Later · {backOn(nextLater)}
            </button>
          )}
        </div>
      )}

      {rest.length > 0 && (
        <ul className="divide-y divide-border" data-testid="trip-jobs">
          {rest.map((j) => {
            const Icon = ICON[j.kind];
            const off = isLater(j, later);
            return (
              <li key={j.id} className="flex min-h-16 items-center gap-3 py-2.5">
                <span
                  className={cn(
                    "grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2",
                    j.done ? "border-safe bg-safe text-background" : "border-muted-foreground/50 text-muted-foreground",
                  )}
                  aria-hidden="true"
                >
                  {j.done ? <Check className="h-4 w-4" strokeWidth={3} /> : <Icon className="h-3.5 w-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="sr-only">{j.done ? "Done: " : "To do: "}</span>
                  <b className={cn("block text-[0.95rem] font-semibold", j.done && "text-muted-foreground")}>{j.title}</b>
                  <small className="block truncate text-[0.8125rem] text-muted-foreground">{off ? `Later · ${backOn(later[j.id])}` : j.sub}</small>
                </span>
                {off ? (
                  <button
                    type="button"
                    onClick={() => setLater(j.id, null)}
                    className="-mr-2 inline-flex h-11 shrink-0 items-center px-2 text-[0.8125rem] font-semibold text-primary"
                  >
                    Do it now
                  </button>
                ) : !j.done && j.due && (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums",
                      isOverdue(j.due) ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {isOverdue(j.due) ? "Now" : shortDay(j.due)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default TripReady;
