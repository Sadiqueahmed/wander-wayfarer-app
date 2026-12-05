import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/design";
import { PERMIT_DATA, permitsLink } from "@/data/permits";
import { guideForState } from "@/data/stateGuides";
import { usePermitTracker, type PermitRecord } from "@/hooks/usePermitTracker";
import { byUrgency } from "@/lib/permitReminder";
import PermitStatusControls, { PermitStatusPill } from "./PermitStatusControls";
import { cardId } from "./needs";

const permitName = (state: string) => PERMIT_DATA[state]?.permitType.split(" (")[0] ?? "Permit";

interface ListProps {
  permits: PermitRecord[];
  tracker: ReturnType<typeof usePermitTracker>;
  /** Link each card to its state's card on /permits (fee, steps, where to apply). Off on /permits itself. */
  guideLinks?: boolean;
}

/** That state's card on /permits, with the state picked. */
const guideLink = (state: string) => {
  const slug = guideForState(state)?.slug;
  return slug ? permitsLink([state], undefined, cardId(slug)) : null;
};

/** Tracked permits as cards, ones needing action first, each with its status and the buttons to move it along. */
export const TrackedPermitList = ({ permits, tracker, guideLinks }: ListProps) => (
  <ul className="grid gap-3 sm:grid-cols-2">
    {byUrgency(permits).map((p) => (
      <li key={p.id} className="rounded-xl border border-border bg-card p-4">
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium">{p.state}</p>
            <p className="text-xs text-muted-foreground">{permitName(p.state)}</p>
          </div>
          <PermitStatusPill status={p.status} />
        </div>
        <PermitStatusControls p={p} tracker={tracker} />
        {guideLinks && guideLink(p.state) && (
          <Link
            to={guideLink(p.state)!}
            className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:underline"
          >
            Fees, steps and where to apply
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </li>
    ))}
  </ul>
);

/**
 * The rider's whole permit checklist (Me → Documents). Permits are added from
 * their card on /permits, where the fee, steps and portal link sit alongside.
 */
const PermitTracker = ({ userId }: { userId: string }) => {
  const tracker = usePermitTracker(userId);
  if (tracker.loading) return null;
  if (!tracker.permits.length)
    return (
      <EmptyState
        compact
        icon={ShieldCheck}
        title="No permits tracked yet"
        description="Check what your trip needs, then track each permit and tick it off as you apply."
        action={{ label: "Check permits", to: "/permits" }}
      />
    );
  return <TrackedPermitList permits={tracker.permits} tracker={tracker} guideLinks />;
};

export default PermitTracker;
