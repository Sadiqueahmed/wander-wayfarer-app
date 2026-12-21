/**
 * "Which permits does my trip need?" (R1.39): pick states on the tile map,
 * say who's travelling and (optionally) the trip, and get a "Your trip"
 * summary plus one pass-style card per state.
 */
import { useState } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PERMIT_STATES, permitsFor, type Traveller } from "@/data/permits";
import type { usePermitTracker } from "@/hooks/usePermitTracker";
import { permitsByState, type PermitRecord } from "@/lib/permitReminder";
import { MAX_RIDERS, MAX_TRIP_DAYS, nextAction, permitFit, permitProgress, tripPermitTotal, type TripDetails } from "@/lib/permitFit";
import { cn } from "@/lib/utils";
import PermitPassCard from "./PermitPassCard";
import StatePickerMap from "./StatePickerMap";
import { TripBar, TripPanel, type TripSummary } from "./TripPanel";
import { CARDS_ID, tripLine } from "./needs";

interface Props {
  states: string[];
  traveller: Traveller;
  trip: TripDetails;
  onStatesChange: (states: string[]) => void;
  onTravellerChange: (t: Traveller) => void;
  onTripChange: (trip: TripDetails) => void;
  userId?: string;
  tracker: ReturnType<typeof usePermitTracker>;
  /** Scroll to the check-gate map, opened on this state. */
  onShowGates: (state: string) => void;
}

/** Number boxes without the browser's up/down arrows. */
const NO_SPIN = "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

const segment = (on: boolean) =>
  cn(
    "min-h-11 flex-1 rounded-full px-4 text-sm transition-colors motion-reduce:transition-none sm:flex-none",
    on ? "bg-card font-semibold text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
  );

const PermitWizard = ({ states, traveller, trip, onStatesChange, onTravellerChange, onTripChange, userId, tracker, onShowGates }: Props) => {
  const [tripOpen, setTripOpen] = useState(false);

  // Tracking is for Indian visitors' permits (foreign permits go through e-FRRO).
  const records = traveller === "indian" ? permitsByState(tracker.permits, trip.tripId) : new Map<string, PermitRecord>();
  const needs = permitsFor(states, traveller);
  const fits = needs.map((n) => (traveller === "indian" && n.info ? permitFit(n.info, trip) : {}));
  const summary: TripSummary = {
    needs,
    fits,
    records,
    trip,
    traveller,
    progress: permitProgress(
      needs.map((n) => ({ state: n.guide.state, need: n.need })),
      [...records.values()],
    ),
    total: tripPermitTotal(needs.flatMap((n, i) => (traveller === "indian" && n.info ? [fits[i]] : []))),
    next: nextAction(
      needs.map((n, i) => ({ state: n.guide.state, need: n.need, how: n.info?.processingTime, tooShort: fits[i].tooShort?.text })),
      [...records.values()],
    ),
  };
  const toApply = needs.filter((n) => n.need !== "none").length;
  const trackedStates = PERMIT_STATES.filter((s) => tracker.permits.some((p) => p.state === s));
  const line = tripLine(trip);

  const toggle = (s: string) => onStatesChange(states.includes(s) ? states.filter((x) => x !== s) : PERMIT_STATES.filter((x) => x === s || states.includes(x)));

  const track = (state: string) =>
    tracker.add.mutate(
      { state, tripDate: trip.from, tripId: trip.tripId },
      {
        onSuccess: () =>
          toast.success(`Tracking your ${state} permit`, {
            description: trip.from ? "If it isn't sorted the week before your trip, we'll flag it here and on your profile." : "Tick it off on its card as you apply.",
          }),
        onError: () => toast.error("Couldn't add that permit. Try again."),
      },
    );

  const num = (v: string) => (v === "" ? undefined : Number.parseInt(v, 10) || undefined);

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-7">
        <div className="min-w-0 space-y-6 rounded-3xl border border-border bg-card p-4 sm:p-7">
          <fieldset>
            <legend className="mb-3 flex w-full items-baseline justify-between gap-3 text-[15px] font-semibold sm:text-base">
              Where are you going?
              <span className="text-xs font-normal text-muted-foreground sm:text-sm">Tap the states on your route</span>
            </legend>
            <StatePickerMap traveller={traveller} picked={states} onToggle={toggle} />
          </fieldset>

          <div className="h-px bg-border" />

          <div className="flex flex-col gap-5 lg:flex-row lg:flex-wrap lg:items-start lg:gap-7">
            <fieldset>
              <legend className="mb-2.5 text-[15px] font-semibold sm:text-base">Who's travelling?</legend>
              <div className="flex rounded-full bg-muted p-1">
                {(
                  [
                    ["indian", "Indian citizens"],
                    ["foreign", "Foreign nationals"],
                  ] as const
                ).map(([key, label]) => (
                  <button key={key} type="button" aria-pressed={traveller === key} className={segment(traveller === key)} onClick={() => onTravellerChange(key)}>
                    {label}
                  </button>
                ))}
              </div>
              {traveller === "foreign" && (
                <p className="mt-2 w-0 min-w-full text-xs text-muted-foreground">Travelling in a mixed group? Each person needs the permit for their own passport.</p>
              )}
            </fieldset>

            <fieldset className="min-w-0 flex-1 lg:min-w-[22rem]">
              <legend className="mb-2.5 hidden text-base font-semibold lg:block">
                Your trip <span className="font-normal text-muted-foreground">(optional)</span>
              </legend>
              <button
                type="button"
                aria-expanded={tripOpen}
                aria-controls="trip-fields"
                onClick={() => setTripOpen((o) => !o)}
                className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-border bg-card px-3.5 text-left lg:hidden"
              >
                <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{line || "Add dates & people"}</span>
                <span className="text-sm text-primary">{tripOpen ? "Done" : line ? "Edit" : "Add"}</span>
              </button>
              <div id="trip-fields" className={cn("mt-3 grid-cols-2 gap-3 sm:grid-cols-[minmax(9.5rem,12rem)_5.5rem_5.5rem] lg:mt-0 lg:grid", tripOpen ? "grid" : "hidden")}>
                <p className="col-span-2 text-xs text-muted-foreground sm:col-span-3">For the right fee, a check that the permit covers your trip, and a reminder the week before.</p>
                <div className="col-span-2 space-y-1 sm:col-span-1">
                  <Label htmlFor="trip-from" className="whitespace-nowrap text-xs">
                    Trip starts
                  </Label>
                  <Input id="trip-from" type="date" value={trip.from ?? ""} onChange={(e) => onTripChange({ ...trip, from: e.target.value || undefined })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="trip-days" className="text-xs">
                    Days
                  </Label>
                  <Input
                    id="trip-days"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_TRIP_DAYS}
                    placeholder="e.g. 7"
                    className={NO_SPIN}
                    value={trip.days ?? ""}
                    onChange={(e) => onTripChange({ ...trip, days: num(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="trip-riders" className="text-xs">
                    People
                  </Label>
                  <Input
                    id="trip-riders"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_RIDERS}
                    placeholder="1"
                    className={NO_SPIN}
                    value={trip.riders ?? ""}
                    onChange={(e) => onTripChange({ ...trip, riders: num(e.target.value) })}
                  />
                </div>
              </div>
            </fieldset>
          </div>
        </div>

        <div className="min-w-0 lg:sticky lg:top-24">
          {states.length === 0 ? (
            <div className="space-y-4 rounded-3xl bg-muted p-5 sm:p-6">
              <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <MapPin className="h-5 w-5" />
              </span>
              <p className="text-sm leading-relaxed">
                <strong className="font-semibold">Pick the states on your trip.</strong> We'll show which permits you need, what they cost and where to apply.
              </p>
              {trackedStates.length > 0 && (
                <Button type="button" className="min-h-11 w-full" onClick={() => onStatesChange(trackedStates)}>
                  {trackedStates.length === 1 ? "Show the permit I'm tracking" : `Show the ${trackedStates.length} permits I'm tracking`}
                </Button>
              )}
            </div>
          ) : (
            <TripPanel summary={summary} className="hidden lg:flex" />
          )}
        </div>
      </div>

      {states.length > 0 && (
        <section id={CARDS_ID} aria-labelledby={`${CARDS_ID}-title`} aria-live="polite" className="mt-10 scroll-mt-20 sm:mt-14">
          <h2 id={`${CARDS_ID}-title`} className="mb-4 font-display text-2xl sm:mb-5 sm:text-3xl">
            {toApply === 0 ? "No permits needed for these states" : toApply === 1 ? "Your permit" : `Your ${toApply} permits`}
          </h2>
          <ul className="space-y-4 sm:space-y-5">
            {needs.map((p, i) => (
              <PermitPassCard
                key={p.guide.state}
                p={p}
                fit={fits[i]}
                trip={trip}
                traveller={traveller}
                userId={userId}
                record={records.get(p.guide.state)}
                tracker={tracker}
                onTrack={() => track(p.guide.state)}
                onShowGates={onShowGates}
              />
            ))}
          </ul>
          <TripBar summary={summary} />
        </section>
      )}
    </>
  );
};

export default PermitWizard;
