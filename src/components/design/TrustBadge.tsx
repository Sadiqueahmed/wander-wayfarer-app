import { BadgeCheck, Clock, Users } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * verified    = checked by the team or a verified host
 * community   = added by a traveller, visible but not yet confirmed
 * pending     = waiting for moderation (owner/admin views only)
 */
export type TrustStatus = "verified" | "community" | "pending";

const CONFIG: Record<TrustStatus, { label: string; icon: typeof BadgeCheck; className: string }> = {
  verified: { label: "Verified", icon: BadgeCheck, className: "bg-forest/10 text-forest" },
  community: { label: "Community-added, unverified", icon: Users, className: "bg-muted text-muted-foreground" },
  pending: { label: "Awaiting review", icon: Clock, className: "bg-primary/10 text-primary" },
};

interface TrustBadgeProps {
  status: TrustStatus;
  /** Over a photo or dark tile: a solid paper chip with espresso text in both themes. */
  onMedia?: boolean;
  className?: string;
}

/** Says honestly how much a place or listing has been checked. */
const TrustBadge = ({ status, onMedia = false, className }: TrustBadgeProps) => {
  const { label, icon: Icon, className: tone } = CONFIG[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        onMedia ? "bg-paper/95 text-espresso" : tone,
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
};

export default TrustBadge;
