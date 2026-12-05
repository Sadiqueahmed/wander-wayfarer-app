/**
 * "Your trip" (R1.39): the whole answer at a glance. On desktop a sticky
 * panel beside the picker; on phones a slim bar above the bottom nav that
 * jumps to the permit cards and steps aside while they're on screen.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { PermitNeed, Traveller } from "@/data/permits";
import type { PermitRecord } from "@/hooks/usePermitTracker";
import { inr, type NextAction, type PermitFit, type TripDetails } from "@/lib/permitFit";
import { cn } from "@/lib/utils";
import { CARDS_ID, NEED_DOT, NEED_SHORT, cardId, scrollToId, shortPermitName, tripLine } from "./needs";

export interface TripSummary {
  needs: PermitNeed[];
  fits: PermitFit[];
  records: Map<string, PermitRecord>;
  trip: TripDetails;
  traveller: Traveller;
  /** Signed in and tracking at least one of these permits. */
  progress: { sorted: number; total: number; tracked: number };
  total: { known: number; someUnknown: boolean };
  next: NextAction | null;
}

const STATUS_PILL: Record<string, { label: string; className: string }> = {
  received: { label: "Got it", className: "bg-safe text-white" },
  applied: { label: "Applied", className: "bg-brand text-espresso" },
  expired: { label: "Expired", className: "bg-destructive text-white" },
  not_applied: { label: "To do", className: "bg-background/15 text-background" },
};

const unknownFeeStates = (s: TripSummary) =>
  s.needs.filter((n, i) => n.need !== "none" && s.fits[i]?.total === undefined).map((n) => n.guide.state);

const permitCount = (s: TripSummary) => s.needs.filter((n) => n.need !== "none").length;

/** "₹700 + Sikkim" / "₹700" / "Shown when you apply" / "On e-FRRO". */
function feeText(s: TripSummary): string {
  if (s.traveller === "foreign") return "Paid on e-FRRO";
  const unknown = unknownFeeStates(s);
  if (!s.total.known) return unknown.length ? "Shown when you apply" : "None";
  return unknown.length ? `${inr(s.total.known)} + ${unknown.join(", ")}` : inr(s.total.known);
}

const Progress = ({ sorted, total, inverse }: { sorted: number; total: number; inverse?: boolean }) => (
  <div
    role="progressbar"
    aria-label="Permits sorted"
    aria-valuemin={0}
    aria-valuemax={total}
    aria-valuenow={sorted}
    className={cn("h-1.5 flex-1 overflow-hidden rounded-full", inverse ? "bg-background/15" : "bg-muted")}
  >
    <div className="h-full rounded-full bg-safe transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${total ? (sorted / total) * 100 : 0}%` }} />
  </div>
);

export const TripPanel = ({ summary: s, className }: { summary: TripSummary; className?: string }) => {
  const count = permitCount(s);
  const line = tripLine(s.trip);
  const riders = s.trip.riders ?? 1;

  return (
    <aside aria-label="Your trip at a glance" className={cn("flex flex-col gap-5 rounded-3xl bg-foreground p-6 text-background", className)}>
      <div>
        <p className="text-sm text-background/70">Your trip{line && ` · ${line}`}</p>
        <p className="mt-1 font-display text-3xl leading-tight">
          {count === 0 ? "No permits needed" : count === 1 ? "You need 1 permit" : `You need ${count} permits`}
        </p>
      </div>

      {s.progress.tracked > 0 && (
        <div className="flex items-center gap-3 text-sm">
          <Progress sorted={s.progress.sorted} total={s.progress.total} inverse />
          <span>
            <strong className="font-semibold tabular-nums">
              {s.progress.sorted} of {s.progress.total}
            </strong>{" "}
            sorted
          </span>
        </div>
      )}

      <ul className="divide-y divide-background/15 border-y border-background/15">
        {s.needs.map((n, i) => {
          const rec = s.records.get(n.guide.state);
          const fee = s.traveller === "indian" && s.fits[i]?.each !== undefined ? inr(s.fits[i].total ?? s.fits[i].each!) : undefined;
          const name = n.need === "none" ? NEED_SHORT.none : shortPermitName(n.guide.state, s.traveller);
          const pill = n.need === "none" || s.traveller === "foreign" ? undefined : rec ? STATUS_PILL[rec.status] : s.progress.tracked > 0 ? STATUS_PILL.not_applied : undefined;
          return (
            <li key={n.guide.state}>
              <button
                type="button"
                onClick={() => scrollToId(cardId(n.guide.slug))}
                className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-background/60"
              >
                <span aria-hidden="true" className={cn("h-2.5 w-2.5 shrink-0 rounded-[3px]", NEED_DOT[n.need])} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-tight">{n.guide.state}</span>
                  <span className="text-xs text-background/70">
                    {name}
                    {n.need === "areas" && s.traveller === "indian" && " · some areas"}
                    {fee && ` · ${fee}`}
                  </span>
                </span>
                {pill && (
                  <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", pill.className)}>
                    {rec?.status === "received" && <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />}
                    {pill.label}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {count > 0 && (
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-background/70">Permit fees{riders > 1 && s.traveller === "indian" ? ` for ${riders}` : ""}</span>
          <span className="text-right text-lg font-semibold tabular-nums">{feeText(s)}</span>
        </div>
      )}

      {s.next && (
        <p
          className={cn(
            "flex items-start gap-2.5 rounded-2xl p-3.5 text-sm",
            s.next.tone === "done" ? "bg-safe/25" : "bg-background/10",
          )}
        >
          {s.next.tone === "warn" ? (
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          ) : s.next.tone === "done" ? (
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          )}
          <span>
            {s.next.state && (
              <>
                Next: <strong className="font-semibold">{s.next.state}</strong>.{" "}
              </>
            )}
            {s.traveller === "foreign" && s.next.tone === "info" ? "Apply on e-FRRO before you travel." : /[.!?]$/.test(s.next.text) ? s.next.text : `${s.next.text}.`}
          </span>
        </p>
      )}
    </aside>
  );
};

/**
 * Phones: the trip in one line, above the bottom nav and beside the help
 * button. Shown only while the permit cards are still below the screen.
 */
export const TripBar = ({ summary: s }: { summary: TripSummary }) => {
  const [cardsBelow, setCardsBelow] = useState(true);

  useEffect(() => {
    const el = document.getElementById(CARDS_ID);
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setCardsBelow(!e.isIntersecting && e.boundingClientRect.top > 0));
    io.observe(el);
    return () => io.disconnect();
  }, [s.needs.length]);

  const count = permitCount(s);
  if (!s.needs.length || !cardsBelow) return null;

  // Portalled: the page's sections animate in with a transform, which would pin a fixed child to the section.
  return createPortal(
    <button
      type="button"
      onClick={() => scrollToId(CARDS_ID)}
      aria-label={`${count === 1 ? "1 permit" : `${count} permits`} for this trip. Show them.`}
      className="fixed fab-offset left-3 right-20 z-30 flex items-center gap-3 rounded-2xl bg-foreground px-4 py-3 text-left text-background shadow-xl lg:hidden"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {count === 0 ? "No permits needed" : `${count === 1 ? "1 permit" : `${count} permits`} · ${feeText(s)}`}
        </span>
        {s.progress.tracked > 0 && (
          <span className="mt-1.5 flex items-center gap-2 text-xs text-background/70">
            <Progress sorted={s.progress.sorted} total={s.progress.total} inverse />
            {s.progress.sorted} of {s.progress.total} sorted
          </span>
        )}
      </span>
      <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
    </button>,
    document.body,
  );
};
