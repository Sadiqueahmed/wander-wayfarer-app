import { ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/design";
import { PERMIT_DATA } from "@/data/permits";
import { usePermitTracker, type PermitRecord } from "@/hooks/usePermitTracker";
import PermitStatusControls, { PermitStatusPill } from "./PermitStatusControls";

const permitName = (state: string) => PERMIT_DATA[state]?.permitType.split(" (")[0] ?? "Permit";

interface ListProps {
  permits: PermitRecord[];
  tracker: ReturnType<typeof usePermitTracker>;
}

/** Tracked permits as cards, each with its status and the buttons to move it along. */
export const TrackedPermitList = ({ permits, tracker }: ListProps) => (
  <ul className="grid gap-3 sm:grid-cols-2">
    {permits.map((p) => (
      <li key={p.id} className="rounded-xl border border-border bg-card p-4">
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium">{p.state}</p>
            <p className="text-xs text-muted-foreground">{permitName(p.state)}</p>
          </div>
          <PermitStatusPill status={p.status} />
        </div>
        <PermitStatusControls p={p} tracker={tracker} />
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
  return <TrackedPermitList permits={tracker.permits} tracker={tracker} />;
};

export default PermitTracker;
