import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, Check, CheckCircle2, ExternalLink, FileCheck, MapPin, Plus, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/design";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PERMIT_STATES, permitsFor, type PermitNeed, type Traveller } from "@/data/permits";
import { formatCheckedOn, stateGuidePath } from "@/data/stateGuides";
import type { PermitRecord, usePermitTracker } from "@/hooks/usePermitTracker";
import { MAX_RIDERS, MAX_TRIP_DAYS, inr, permitFit, permitProgress, tripPermitTotal, type PermitFit, type TripDetails } from "@/lib/permitFit";
import { cn } from "@/lib/utils";
import PermitStatusControls, { PermitStatusPill } from "./PermitStatusControls";

const NEED_LABEL: Record<PermitNeed["need"], string> = {
  permit: "Permit needed",
  areas: "Some areas only",
  none: "No permit",
};

const NEED_PILL: Record<PermitNeed["need"], string> = {
  permit: "bg-primary/10 text-primary",
  areas: "bg-river/10 text-river",
  none: "bg-forest/10 text-forest",
};

/** States whose ILP check gates are on the map below. */
const GATE_STATES = new Set(["Arunachal Pradesh", "Nagaland"]);

const chip = (on: boolean) =>
  cn(
    "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-colors",
    on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-foreground/30",
  );

const cardId = (p: PermitNeed) => `permit-${p.guide.slug}`;

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

const Step = ({ n, title, children }: { n: number; title: string; children: ReactNode }) => (
  <li className="relative pl-9">
    <span
      aria-hidden="true"
      className="absolute left-0 top-0 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-semibold tabular-nums text-primary-foreground"
    >
      {n}
    </span>
    <h4 className="text-sm font-semibold leading-6">{title}</h4>
    <div className="mt-1.5">{children}</div>
  </li>
);

const CheckedBadge = ({ iso }: { iso: string }) => (
  <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
    <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
    Checked {formatCheckedOn(iso)}
  </p>
);

interface CardProps {
  p: PermitNeed;
  fit: PermitFit;
  trip: TripDetails;
  traveller: Traveller;
  userId?: string;
  /** This state's row in the rider's permit checklist, once they track it. */
  record?: PermitRecord;
  tracker: ReturnType<typeof usePermitTracker>;
  onTrack: () => void;
  onShowGates: (state: string) => void;
}

const NeedCard = ({ p, fit, trip, traveller, userId, record, tracker, onTrack, onShowGates }: CardProps) => {
  const { guide, info } = p;
  const guideLink = `${stateGuidePath(guide)}#permits`;

  if (p.need === "none") {
    return (
      <li id={cardId(p)} className="flex scroll-mt-24 items-start gap-3 rounded-xl border border-border bg-card p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-forest" aria-hidden="true" />
        <div className="min-w-0 text-sm">
          <p className="font-medium">
            {guide.state} <span className="font-normal text-muted-foreground">· {NEED_LABEL.none}</span>
          </p>
          <p className="mt-0.5 text-muted-foreground">{traveller === "foreign" ? guide.permits.foreigners : guide.permits.summary}</p>
        </div>
      </li>
    );
  }

  const riders = trip.riders ?? 1;
  // Step 3 already says to carry the permit with photo ID.
  const notes = info?.notes.filter((n) => !/^Carry the permit/i.test(n)) ?? [];
  const fee =
    fit.each !== undefined ? (
      <>
        {inr(fit.each)} each{fit.tier && <span className="font-normal text-muted-foreground"> · {fit.tier}</span>}
        {riders > 1 && fit.total !== undefined && (
          <span className="block text-xs font-normal text-muted-foreground">
            {inr(fit.total)} for {riders}
          </span>
        )}
      </>
    ) : (
      info?.cost
    );

  const applyButtons = (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      {p.apply?.map((a) => (
        <Button key={a.url} asChild size="sm" className="w-full sm:w-auto">
          <a href={a.url} target="_blank" rel="noopener noreferrer">
            {a.label}
            <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </Button>
      ))}
      {!record &&
        (userId ? (
          <Button size="sm" variant="outline" className="w-full sm:w-auto" disabled={tracker.add.isPending} onClick={onTrack}>
            <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Track this permit
          </Button>
        ) : (
          <Link to="/auth?redirect=%2Fpermits" className="inline-flex min-h-10 items-center justify-center text-sm text-primary underline underline-offset-2">
            Sign in to track it
          </Link>
        ))}
    </div>
  );

  return (
    <li id={cardId(p)} className="scroll-mt-24 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-xl">{guide.state}</h3>
          {p.name && <p className="text-sm text-muted-foreground">{p.name}</p>}
          <CheckedBadge iso={guide.checkedOn} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", NEED_PILL[p.need])}>{NEED_LABEL[p.need]}</span>
          {traveller === "indian" && record && <PermitStatusPill status={record.status} />}
        </div>
      </div>

      {traveller === "indian" && info ? (
        <>
          {/* Phone: one muted box with divided rows (no box-in-box). sm+: three boxes in a row. */}
          <dl className="mt-4 divide-y divide-border rounded-lg bg-muted/50 text-sm sm:grid sm:grid-cols-3 sm:gap-3 sm:divide-y-0 sm:bg-transparent">
            {(
              [
                ["Fee", fee],
                ["Valid for", info.validFor],
                ["How", info.processingTime],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[4.5rem_1fr] items-baseline gap-3 px-3 py-2.5 sm:block sm:rounded-lg sm:bg-muted/50 sm:p-3">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          {fit.tooShort && (
            <p role="note" className="mt-3 flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {fit.tooShort.text}
            </p>
          )}

          <ol className="mt-5 space-y-5">
            <Step n={1} title="Get these ready">
              <ul className="space-y-1 text-sm">
                {info.requirements.map((r) => (
                  <li key={r} className="flex gap-2">
                    <FileCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    {r}
                  </li>
                ))}
              </ul>
            </Step>
            <Step n={2} title="Apply on the official site">
              {applyButtons}
              {record && (
                <div className="mt-3 rounded-lg bg-muted/50 p-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Your permit</p>
                  <PermitStatusControls p={record} tracker={tracker} />
                </div>
              )}
            </Step>
            <Step n={3} title="Carry it">
              <p className="text-sm">Keep the permit with your photo ID for the whole trip.</p>
              {GATE_STATES.has(guide.state) && (
                <button
                  type="button"
                  onClick={() => onShowGates(guide.state)}
                  className="mt-1 inline-flex min-h-10 items-center gap-1 text-sm text-primary underline underline-offset-2"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Where it's checked
                </button>
              )}
            </Step>
          </ol>

          {notes.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <h4 className="text-sm font-semibold">Good to know</h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="mt-3 text-sm">{guide.permits.foreigners}</p>
          {p.apply?.length ? (
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {p.apply.map((a) => (
                <Button key={a.url} asChild size="sm" className="w-full sm:w-auto">
                  <a href={a.url} target="_blank" rel="noopener noreferrer">
                    {a.label}
                    <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </Button>
              ))}
            </div>
          ) : null}
        </>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        <Link to={guideLink} className="text-primary underline underline-offset-2">
          Sources and the full {guide.state} guide
        </Link>
      </p>
    </li>
  );
};

/** One tile per picked state: the whole answer at a glance. Tapping jumps to its card. */
const TILE_STATUS: Partial<Record<PermitRecord["status"], string>> = { applied: "Applied", received: "Got it", expired: "Expired" };

const SummaryStrip = ({ needs, fits, records }: { needs: PermitNeed[]; fits: PermitFit[]; records: Map<string, PermitRecord> }) => (
  <ul className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
    {needs.map((p, i) => (
      <li key={p.guide.state}>
        <button
          type="button"
          onClick={() => scrollTo(cardId(p))}
          className="flex h-full w-full flex-col items-start gap-1.5 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-foreground/30"
        >
          <span className="text-sm font-medium leading-tight">{p.guide.state}</span>
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", NEED_PILL[p.need])}>
            {fits[i].tooShort && <TriangleAlert className="h-3 w-3" aria-label="Trip is longer than this permit covers" />}
            {NEED_LABEL[p.need]}
          </span>
          {records.get(p.guide.state) && TILE_STATUS[records.get(p.guide.state)!.status] && (
            <span className={cn("inline-flex items-center gap-1 text-xs", records.get(p.guide.state)!.status === "received" ? "text-safe" : "text-muted-foreground")}>
              {records.get(p.guide.state)!.status === "received" && <Check className="h-3 w-3" aria-hidden="true" />}
              {TILE_STATUS[records.get(p.guide.state)!.status]}
            </span>
          )}
        </button>
      </li>
    ))}
  </ul>
);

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

/** "Which permits does my trip need?": pick states, who's travelling and the trip, get what to apply for. */
const PermitWizard = ({ states, traveller, trip, onStatesChange, onTravellerChange, onTripChange, userId, tracker, onShowGates }: Props) => {
  // Tracking is for Indian visitors' permits (foreign permits go through e-FRRO).
  const records = new Map(traveller === "indian" ? tracker.permits.map((p) => [p.state, p] as const) : []);
  const needs = permitsFor(states, traveller);
  const toApply = needs.filter((n) => n.need !== "none");
  // Fees are only known for Indian visitors (foreign permits go through e-FRRO).
  const fits = needs.map((n) => (traveller === "indian" && n.info ? permitFit(n.info, trip) : {}));
  const feeFits = needs.flatMap((n, i) => (traveller === "indian" && n.info ? [fits[i]] : []));
  const total = tripPermitTotal(feeFits);
  const riders = trip.riders ?? 1;
  const progress = permitProgress(
    needs.map((n) => ({ state: n.guide.state, need: n.need })),
    [...records.values()],
  );
  const trackedStates = PERMIT_STATES.filter((s) => tracker.permits.some((p) => p.state === s));

  const toggle = (s: string) => onStatesChange(states.includes(s) ? states.filter((x) => x !== s) : PERMIT_STATES.filter((x) => x === s || states.includes(x)));

  const track = (state: string) =>
    tracker.add.mutate(
      { state, tripDate: trip.from },
      {
        onSuccess: () =>
          toast.success(`Tracking your ${state} permit`, {
            description: trip.from ? "We'll flag it if it isn't sorted the week before your trip." : "Tick it off below as you apply.",
          }),
        onError: () => toast.error("Couldn't add that permit. Try again."),
      },
    );

  const num = (v: string) => (v === "" ? undefined : Number.parseInt(v, 10) || undefined);

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">1. Where are you going?</legend>
        <div className="flex flex-wrap gap-2">
          {PERMIT_STATES.map((s) => (
            <button key={s} type="button" aria-pressed={states.includes(s)} className={chip(states.includes(s))} onClick={() => toggle(s)}>
              {states.includes(s) && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              {s}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Planning a route? The <Link to="/plan" className="text-primary underline underline-offset-2">trip planner</Link> picks these for you.
        </p>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-sm font-semibold">2. Who's travelling?</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["indian", "Indian citizens"],
              ["foreign", "Foreign nationals"],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={traveller === key} className={chip(traveller === key)} onClick={() => onTravellerChange(key)}>
              {label}
            </button>
          ))}
        </div>
        {traveller === "foreign" && (
          <p className="mt-2 text-xs text-muted-foreground">Travelling in a mixed group? Each person needs the permit for their own passport.</p>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm font-semibold">
          3. Your trip <span className="font-normal text-muted-foreground">(optional)</span>
        </legend>
        <p className="mb-3 text-xs text-muted-foreground">For the right fee, a check that the permit covers your trip, and a reminder the week before.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,12rem)_6rem_6rem]">
          <div className="col-span-2 space-y-1 sm:col-span-1">
            <Label htmlFor="trip-from" className="text-xs">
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
              value={trip.riders ?? ""}
              onChange={(e) => onTripChange({ ...trip, riders: num(e.target.value) })}
            />
          </div>
        </div>
      </fieldset>

      <div aria-live="polite">
        {states.length === 0 ? (
          <EmptyState
            compact
            icon={MapPin}
            title="Pick the states on your trip"
            description="We'll show which permits you need, what they cost and where to apply."
            action={
              trackedStates.length > 0
                ? { label: trackedStates.length === 1 ? "Show the permit I'm tracking" : `Show the ${trackedStates.length} permits I'm tracking`, onClick: () => onStatesChange(trackedStates) }
                : undefined
            }
          />
        ) : (
          <>
            <p className="mb-3 flex items-start gap-2 font-medium">
              {toApply.length ? (
                <>
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    {toApply.length === 1 ? "You need 1 permit" : `You need ${toApply.length} permits`}
                    {toApply.some((n) => n.need === "areas") && <span className="font-normal text-muted-foreground"> (one only for some areas)</span>}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-forest" aria-hidden="true" />
                  No permits needed for these states
                </>
              )}
            </p>

            {progress.tracked > 0 && (
              <p className="-mt-1 mb-3 text-sm text-muted-foreground">
                <span className="font-semibold tabular-nums text-foreground">
                  {progress.sorted} of {progress.total}
                </span>{" "}
                sorted
              </p>
            )}

            {needs.length > 1 && <SummaryStrip needs={needs} fits={fits} records={records} />}

            {total.known > 0 && (
              <p className="mb-4 rounded-xl bg-muted/50 px-4 py-3 text-sm">
                Permit fees for this trip:{" "}
                <span className="font-semibold tabular-nums">{inr(total.known)}</span>
                {riders > 1 && <span className="text-muted-foreground"> for {riders} people</span>}
                {total.someUnknown && <span className="text-muted-foreground">, plus fees shown when you apply</span>}
              </p>
            )}

            <ul className="space-y-3">
              {needs.map((p, i) => (
                <NeedCard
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
          </>
        )}
      </div>
    </div>
  );
};

export default PermitWizard;
