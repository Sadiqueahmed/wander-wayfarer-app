/**
 * The ride strip under each coffee-ride card (R1.45i): a small drawn route,
 * the km and arrival time, and whether the cafe is open when you get there.
 * This is the part Apple Maps and Airbnb don't have: they say "open now",
 * which is wrong for a two-hour ride.
 */
import { Check, Clock, HelpCircle, X } from "lucide-react";
import { istTimeLabel, type Arrival, type ArrivalState } from "@/lib/cafes";
import { cn } from "@/lib/utils";

const STATE_STYLE: Record<ArrivalState, { className: string; Icon: React.ElementType }> = {
  open: { className: "bg-forest/10 text-forest", Icon: Check },
  opens_later: { className: "bg-amber-100 text-amber-800", Icon: Clock },
  closed_day: { className: "bg-muted text-muted-foreground", Icon: X },
  closed_by_then: { className: "bg-muted text-muted-foreground", Icon: X },
  unknown: { className: "bg-muted text-muted-foreground", Icon: HelpCircle },
};

export const ArrivalChip = ({ arrival, className }: { arrival: Arrival; className?: string }) => {
  const { className: tone, Icon } = STATE_STYLE[arrival.state];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full py-1 pl-2 pr-2.5 text-xs font-bold",
        tone,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />
      {arrival.label}
    </span>
  );
};

/** Three gentle bends so no two cards draw the exact same road. */
const ROUTES = [
  "M5 20 C 18 4, 30 26, 44 12 S 62 6, 68 7",
  "M5 18 C 22 10, 44 22, 68 9",
  "M5 8 C 20 24, 40 2, 68 18",
];

interface Props {
  km: number;
  arrival: Arrival;
  /** Picks one of the drawn routes. */
  seed: number;
  className?: string;
}

const RideStrip = ({ km, arrival, seed, className }: Props) => {
  const dim = arrival.state === "closed_day" || arrival.state === "closed_by_then";
  const d = ROUTES[Math.abs(seed) % ROUTES.length];
  const end = d.match(/(\d+) (\d+)$/);
  return (
    <div className={cn("flex min-w-0 items-center gap-2.5 rounded-2xl bg-muted/70 px-3 py-2.5", className)}>
      <svg viewBox="0 0 74 26" className="h-[26px] w-[64px] shrink-0" aria-hidden="true">
        <path
          d={d}
          fill="none"
          className={dim ? "stroke-muted-foreground" : "stroke-primary"}
          strokeWidth="2.2"
          strokeDasharray="1 4.2"
          strokeLinecap="round"
        />
        <circle cx="5" cy={d.split(" ")[1]} r="3.5" className="fill-foreground" />
        <circle cx={end?.[1]} cy={end?.[2]} r="4.5" className={dim ? "fill-muted-foreground" : "fill-primary"} />
      </svg>
      <p className="min-w-0 whitespace-nowrap text-sm font-bold leading-tight tabular-nums text-foreground">
        {km} km
        <span className="block text-xs font-medium text-muted-foreground">arrive {istTimeLabel(arrival.arrive)}</span>
      </p>
      <ArrivalChip arrival={arrival} className="ml-auto" />
    </div>
  );
};

export default RideStrip;
