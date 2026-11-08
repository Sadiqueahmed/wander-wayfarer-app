/**
 * PermitGate: the planner's "permits needed on this route" notice. The
 * details live on /permits, which opens with the route's states picked.
 */
import { Link } from "react-router-dom";
import { ArrowRight, ShieldAlert } from "lucide-react";
import { PERMIT_DATA, permitsLink } from "@/data/permits";

interface PermitGateProps {
  detectedStates: string[];
}

const PermitGate = ({ detectedStates }: PermitGateProps) => {
  if (detectedStates.length === 0) return null;
  const names = detectedStates.map((s) => `${s} (${PERMIT_DATA[s]?.permitType.split(" (")[0] ?? "permit"})`);

  return (
    <div className="rounded-xl border-2 border-permit-alert bg-permit-alert/10 p-4">
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-permit-alert" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Permits needed on this route</p>
          <p className="mt-1 text-xs text-muted-foreground">{names.join(" · ")}. Sort them out before you set off.</p>
          <Link
            to={permitsLink(detectedStates)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-permit-alert px-3 py-1.5 text-xs font-semibold text-permit-foreground hover:opacity-90"
          >
            What to apply for and how
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default PermitGate;
