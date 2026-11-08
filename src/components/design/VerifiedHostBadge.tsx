import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface VerifiedHostBadgeProps {
  /** What was checked and when, e.g. from verifiedHostLine(); read out to screen readers and shown on hover. */
  detail?: string | null;
  onMedia?: boolean;
  className?: string;
}

/**
 * The team checked who runs this listing (photo ID, and sometimes registration
 * or a visit). Stronger than TrustBadge "Verified", which is about the listing.
 */
const VerifiedHostBadge = ({ detail, onMedia = false, className }: VerifiedHostBadgeProps) => (
  <span
    title={detail ?? undefined}
    className={cn(
      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
      onMedia ? "bg-paper/95 text-forest" : "bg-forest text-forest-foreground",
      className,
    )}
  >
    <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
    Verified host
    {detail && <span className="sr-only">: {detail}</span>}
  </span>
);

export default VerifiedHostBadge;
