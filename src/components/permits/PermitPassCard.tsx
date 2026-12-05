/**
 * One state's permit as a pass (R1.39): a band in the need colour, a
 * perforated edge, three facts, then Get ready → Apply → Carry it, each step
 * ticked off from the rider's own tracker.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, ExternalLink, FileCheck, MapPin, Plus, ShieldCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PermitNeed, Traveller } from "@/data/permits";
import { formatCheckedOn, stateGuidePath } from "@/data/stateGuides";
import type { PermitRecord, usePermitTracker } from "@/hooks/usePermitTracker";
import { inr, type PermitFit, type TripDetails } from "@/lib/permitFit";
import { cn } from "@/lib/utils";
import PermitStatusControls from "./PermitStatusControls";
import { NEED_LABEL, NEED_SOLID, cardId } from "./needs";

/** States whose ILP check gates are on the map at the end of the page. */
const GATE_STATES = new Set(["Arunachal Pradesh", "Nagaland"]);

/** Season and festival notes are worth a callout; the rest go under "Good to know". */
const CALLOUT = /festival|rush/i;

const STATUS_CHIP: Record<PermitRecord["status"], { label: string; className: string }> = {
  not_applied: { label: "Not applied", className: "text-muted-foreground" },
  applied: { label: "Applied", className: "text-primary" },
  received: { label: "Got it", className: "text-safe" },
  expired: { label: "Expired", className: "text-destructive" },
};

type StepState = "done" | "current" | "todo";

const Step = ({ n, title, state, last, children }: { n: number; title: string; state: StepState; last?: boolean; children: ReactNode }) => (
  <li className={cn("relative pl-11 sm:pl-0", !last && "pb-5 sm:pb-0")}>
    {!last && (
      <span aria-hidden="true" className={cn("absolute bottom-1 left-[15px] top-9 w-0.5 rounded-full sm:hidden", state === "done" ? "bg-safe" : "bg-border")} />
    )}
    <div className="flex min-h-8 items-center gap-2.5 sm:mb-3">
      <span
        className={cn(
          "absolute left-0 top-0 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums sm:static",
          state === "done" && "bg-safe text-white",
          state === "current" && "border-2 border-primary bg-card text-primary",
          state === "todo" && "border-2 border-border bg-card text-muted-foreground",
        )}
      >
        {state === "done" ? <Check className="h-4 w-4" strokeWidth={3} aria-label="Done" /> : n}
      </span>
      <h4 className="text-[15px] font-semibold">{title}</h4>
      {!last && <span aria-hidden="true" className={cn("hidden h-0.5 flex-1 rounded-full sm:block", state === "done" ? "bg-safe" : "bg-border")} />}
    </div>
    <div className="mt-1.5 sm:mt-0">{children}</div>
  </li>
);

const Fact = ({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) => (
  <div className="min-w-0 rounded-xl bg-muted p-2.5 sm:rounded-2xl sm:p-4">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 text-sm font-semibold leading-snug sm:text-lg">{value}</dd>
    {sub && <dd className="mt-0.5 hidden text-xs text-muted-foreground sm:block">{sub}</dd>}
  </div>
);

/** The ticket edge between band and body: two notches and a dashed tear line. */
const Perforation = () => (
  <div aria-hidden="true" className="relative h-5">
    <span className="absolute -left-2.5 top-0 h-5 w-5 rounded-full border border-border bg-background" />
    <span className="absolute inset-x-5 top-2.5 border-t-2 border-dashed border-border" />
    <span className="absolute -right-2.5 top-0 h-5 w-5 rounded-full border border-border bg-background" />
  </div>
);

interface Props {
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

const PermitPassCard = ({ p, fit, trip, traveller, userId, record, tracker, onTrack, onShowGates }: Props) => {
  const { guide, info } = p;
  const id = cardId(guide.slug);
  const guideLink = `${stateGuidePath(guide)}#permits`;

  if (p.need === "none") {
    return (
      <li id={id} className="flex scroll-mt-24 items-start gap-3 rounded-2xl border border-border bg-card p-4">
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

  const indian = traveller === "indian" && !!info;
  const status = record?.status;
  const applied = status === "applied" || status === "received";
  const got = status === "received";
  const states: StepState[] = [applied ? "done" : "current", applied ? "done" : "todo", got ? "done" : applied ? "current" : "todo"];
  const riders = trip.riders ?? 1;
  const notes = info?.notes.filter((n) => !/^Carry the permit/i.test(n)) ?? [];
  const callouts = notes.filter((n) => CALLOUT.test(n));
  const more = notes.filter((n) => !CALLOUT.test(n));

  const applyLinks = p.apply?.map((a) => (
    <Button key={a.url} asChild size="sm" variant={indian && applied ? "outline" : "default"} className="w-full sm:w-auto">
      <a href={a.url} target="_blank" rel="noopener noreferrer">
        {a.label}
        <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </Button>
  ));

  // Fee: this trip's per-person fee when we know it, else the range or what the portal says.
  const tiered = info?.fees && info.fees.length > 1 ? info.fees : undefined;
  const feeValue =
    fit.each !== undefined ? (
      <>
        {inr(fit.each)}
        <span className="hidden font-normal sm:inline"> each</span>
      </>
    ) : tiered ? (
      `${inr(tiered[0].inr)}–${inr(tiered[tiered.length - 1].inr)}`
    ) : (
      info?.cost.split(/[;(]/)[0].trim()
    );
  const feeSub = [fit.tier, riders > 1 && fit.total !== undefined && `${inr(fit.total)} for ${riders}`, fit.each === undefined && tiered && "By trip length", fit.each === undefined && !tiered && info?.cost.includes(";") && info.cost.split(";")[1].trim()]
    .filter(Boolean)
    .join(" · ");
  const [validValue, validRest] = (info?.validFor ?? "").split(" (");
  const validSub = trip.days && !fit.tooShort ? `Covers your ${trip.days} day${trip.days === 1 ? "" : "s"}` : validRest?.replace(/\)$/, "");
  const [howValue, ...howRest] = (info?.processingTime ?? "").split(", ");
  const howSub = howRest.join(", ");

  return (
    <li id={id} aria-label={`${guide.state} permit`} className="scroll-mt-24 overflow-hidden rounded-3xl border border-border bg-card">
      <div className={cn("flex items-start justify-between gap-3 px-4 py-4 sm:px-7 sm:py-5", NEED_SOLID[p.need])}>
        <div className="min-w-0">
          {p.name && <p className="text-xs opacity-90 sm:text-sm">{p.name}</p>}
          <h3 className="mt-0.5 font-display text-[26px] leading-tight sm:text-3xl">{guide.state}</h3>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
          {indian && record ? (
            <span className={cn("inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-xs font-bold", STATUS_CHIP[record.status].className)}>
              {got && <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" />}
              {STATUS_CHIP[record.status].label}
            </span>
          ) : (
            p.need === "areas" && <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">{NEED_LABEL.areas}</span>
          )}
          <span className="text-xs opacity-90">Checked {formatCheckedOn(guide.checkedOn)}</span>
        </div>
      </div>

      <Perforation />

      <div className="px-4 pb-5 sm:px-7 sm:pb-7">
        {!indian ? (
          <>
            <p className="text-sm sm:text-[15px]">{guide.permits.foreigners}</p>
            {applyLinks && <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">{applyLinks}</div>}
          </>
        ) : (
          <>
            {p.need === "areas" && <p className="mb-3 text-sm sm:text-[15px]">{guide.permits.summary}</p>}

            <dl className="grid grid-cols-3 gap-2 sm:gap-3">
              <Fact label="Fee" value={feeValue} sub={feeSub || undefined} />
              <Fact label="Valid for" value={validValue} sub={validSub} />
              <Fact label="How" value={howValue} sub={howSub ? howSub[0].toUpperCase() + howSub.slice(1) : undefined} />
            </dl>

            {[fit.tooShort?.text, ...callouts].filter(Boolean).map((t) => (
              <p key={t} role="note" className="mt-3 flex items-start gap-2 rounded-xl bg-primary/10 p-3 text-sm">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                {t}
              </p>
            ))}

            <ol className="mt-5 grid gap-0 sm:mt-6 sm:grid-cols-3 sm:gap-6">
              <Step n={1} title="Get these ready" state={states[0]}>
                <ul className="space-y-1.5 text-sm">
                  {info!.requirements.map((r) => (
                    <li key={r} className="flex gap-2">
                      <FileCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      {r}
                    </li>
                  ))}
                </ul>
              </Step>
              <Step n={2} title="Apply" state={states[1]}>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  {applyLinks}
                  {!record &&
                    (userId ? (
                      <Button size="sm" variant="outline" className="w-full sm:w-auto" disabled={tracker.add.isPending} onClick={onTrack}>
                        <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Track this permit
                      </Button>
                    ) : (
                      <Link to="/auth?redirect=%2Fpermits" className="inline-flex min-h-11 items-center justify-center text-sm text-primary underline underline-offset-2">
                        Sign in to track it
                      </Link>
                    ))}
                </div>
                {record && (
                  <div className="mt-3 rounded-xl bg-muted p-3">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">Your permit</p>
                    <PermitStatusControls p={record} tracker={tracker} />
                  </div>
                )}
              </Step>
              <Step n={3} title="Carry it" state={states[2]} last>
                <p className="text-sm">Keep it with your photo ID for the whole trip.</p>
                {GATE_STATES.has(guide.state) && (
                  <button
                    type="button"
                    onClick={() => onShowGates(guide.state)}
                    className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm text-primary underline underline-offset-2"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    Where it's checked
                  </button>
                )}
              </Step>
            </ol>
          </>
        )}

        <div className="mt-5 flex flex-col gap-1 border-t border-border pt-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          {indian && more.length > 0 ? (
            <details className="group min-w-0 flex-1">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                Good to know ({more.length})
                <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <ul className="mb-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {more.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </details>
          ) : (
            <span />
          )}
          <Link to={guideLink} className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-2">
            Sources and the full {guide.state} guide
          </Link>
        </div>
      </div>
    </li>
  );
};

export default PermitPassCard;
