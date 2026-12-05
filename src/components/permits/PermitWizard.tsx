import { Link } from "react-router-dom";
import { Check, CheckCircle2, ExternalLink, FileCheck, MapPin, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/design";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PERMIT_STATES, permitsFor, type PermitNeed, type Traveller } from "@/data/permits";
import { formatCheckedOn, stateGuidePath } from "@/data/stateGuides";
import { usePermitTracker } from "@/hooks/usePermitTracker";
import { cn } from "@/lib/utils";

const NEED_LABEL: Record<PermitNeed["need"], string> = {
  permit: "Permit needed",
  areas: "Some areas only",
  none: "No permit",
};

const chip = (on: boolean) =>
  cn(
    "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-colors",
    on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-foreground/30",
  );

interface CardProps {
  p: PermitNeed;
  traveller: Traveller;
  userId?: string;
  tracked: boolean;
  onTrack: () => void;
  tracking: boolean;
}

const NeedCard = ({ p, traveller, userId, tracked, onTrack, tracking }: CardProps) => {
  const { guide, info } = p;
  const guideLink = `${stateGuidePath(guide)}#permits`;

  if (p.need === "none") {
    return (
      <li className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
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

  return (
    <li className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-xl">{guide.state}</h3>
          {p.name && <p className="text-sm text-muted-foreground">{p.name}</p>}
        </div>
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", p.need === "permit" ? "bg-primary/10 text-primary" : "bg-river/10 text-river")}>
          {NEED_LABEL[p.need]}
        </span>
      </div>

      {traveller === "indian" && info ? (
        <>
          {/* Phone: one muted box with divided rows (no box-in-box). sm+: three boxes in a row. */}
          <dl className="mt-4 divide-y divide-border rounded-lg bg-muted/50 text-sm sm:grid sm:grid-cols-3 sm:gap-3 sm:divide-y-0 sm:bg-transparent">
            {(
              [
                ["Fee", info.cost],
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

          <h4 className="mt-4 text-sm font-semibold">Have these ready</h4>
          <ul className="mt-1.5 space-y-1 text-sm">
            {info.requirements.map((r) => (
              <li key={r} className="flex gap-2">
                <FileCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                {r}
              </li>
            ))}
          </ul>

          {info.notes.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {info.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="mt-3 text-sm">{guide.permits.foreigners}</p>
      )}

      {/* Phone: full-width actions, one per line (labels are too long for two columns at 360px). */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {p.apply?.map((a) => (
          <Button key={a.url} asChild size="sm" className="w-full sm:w-auto">
            <a href={a.url} target="_blank" rel="noopener noreferrer">
              {a.label}
              <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </Button>
        ))}
        {traveller === "indian" &&
          info &&
          (userId ? (
            <Button size="sm" variant="outline" className="w-full sm:w-auto" disabled={tracked || tracking} onClick={onTrack}>
              {tracked ? <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />}
              {tracked ? "Tracking" : "Track this permit"}
            </Button>
          ) : (
            <Link to="/auth?redirect=%2Fpermits" className="inline-flex min-h-10 items-center justify-center text-sm text-primary underline underline-offset-2">
              Sign in to track it
            </Link>
          ))}
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        Checked {formatCheckedOn(guide.checkedOn)} against the official portals.{" "}
        <Link to={guideLink} className="text-primary underline underline-offset-2">
          Sources and the full {guide.state} guide
        </Link>
      </p>
    </li>
  );
};

interface Props {
  states: string[];
  traveller: Traveller;
  onStatesChange: (states: string[]) => void;
  onTravellerChange: (t: Traveller) => void;
  userId?: string;
}

/** "Which permits does my trip need?": pick states and who's travelling, get what to apply for. */
const PermitWizard = ({ states, traveller, onStatesChange, onTravellerChange, userId }: Props) => {
  const tracker = usePermitTracker(userId);
  const tracked = new Set(tracker.permits.map((p) => p.state));
  const needs = permitsFor(states, traveller);
  const toApply = needs.filter((n) => n.need !== "none");

  const toggle = (s: string) => onStatesChange(states.includes(s) ? states.filter((x) => x !== s) : PERMIT_STATES.filter((x) => x === s || states.includes(x)));

  const track = (state: string) =>
    tracker.add.mutate(
      { state },
      {
        onSuccess: () => toast.success(`Tracking your ${state} permit`, { description: "Tick it off below as you apply." }),
        onError: () => toast.error("Couldn't add that permit. Try again."),
      },
    );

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

      <div aria-live="polite">
        {states.length === 0 ? (
          <EmptyState compact icon={MapPin} title="Pick the states on your trip" description="We'll show which permits you need, what they cost and where to apply." />
        ) : (
          <>
            <p className="mb-4 flex items-start gap-2 font-medium">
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
            <ul className="space-y-3">
              {needs.map((p) => (
                <NeedCard
                  key={p.guide.state}
                  p={p}
                  traveller={traveller}
                  userId={userId}
                  tracked={tracked.has(p.guide.state)}
                  tracking={tracker.add.isPending}
                  onTrack={() => track(p.guide.state)}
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
