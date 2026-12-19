/**
 * A Ride Mode card's title (R1.57b): a coloured icon and plain readable text,
 * instead of small grey caps that vanished on a dark phone in sun.
 */
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type RideTone = "fuel" | "atm" | "signal" | "group" | "home" | "trip";

const TONE: Record<RideTone, string> = {
  fuel: "bg-primary/15 text-primary",
  atm: "bg-forest/15 text-forest",
  signal: "bg-river/15 text-river",
  group: "bg-river/15 text-river",
  home: "bg-primary/15 text-primary",
  trip: "bg-muted text-foreground",
};

const RideCardTitle = ({
  icon: Icon,
  tone,
  children,
  as: Tag = "h2",
  className,
  id,
}: {
  icon: LucideIcon;
  tone: RideTone;
  children: React.ReactNode;
  as?: "h2" | "h3" | "span";
  className?: string;
  id?: string;
}) => (
  <Tag id={id} className={cn("flex min-w-0 items-center gap-2.5 text-base font-semibold text-foreground", className)}>
    <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", TONE[tone])} aria-hidden="true">
      <Icon className="h-4 w-4" />
    </span>
    <span className="min-w-0 truncate">{children}</span>
  </Tag>
);

export default RideCardTitle;
