/**
 * "Add as stop" on a cafe page (R1.45g, mockup screen 2). A rider with saved
 * trips picks one and the planner adds the cafe in route order; anyone else
 * starts a new trip to the cafe.
 */
import { Link } from "react-router-dom";
import { ChevronDown, Map as MapIcon, Navigation, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTrips } from "@/hooks/useTrips";
import { addStopLink, planLink } from "@/lib/planner/prefill";
import { cn } from "@/lib/utils";

interface Props {
  cafe: { id: string; name: string; lngLat: [number, number] | null };
  /** "tile": the cafe page's action row (icon over a short label, R1.45j). */
  variant?: "button" | "tile";
  className?: string;
  /** Overrides "Add as stop" for a rider with trips. Without trips it always reads "Plan a ride here". */
  label?: string;
  /** Short text for tight spots (the phone's sticky bar): "Plan a ride". */
  compact?: boolean;
}

/** The cafe page's action tiles: icon over label, 62 px tall. */
export const actionTileClass =
  "flex h-[3.9rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl bg-muted px-1 text-xs font-bold text-primary transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const AddCafeStop = ({ cafe, variant = "button", className, label, compact = false }: Props) => {
  const { trips } = useTrips();
  const newTrip = planLink({ to: cafe.name, lng: cafe.lngLat?.[0], lat: cafe.lngLat?.[1] });
  const recent = cafe.lngLat ? trips.slice(0, 5) : [];

  if (variant === "tile") {
    const tile = (
      <>
        <Plus className="h-5 w-5" aria-hidden="true" />
        Add stop
      </>
    );
    if (recent.length === 0) {
      return (
        <Link to={newTrip} className={cn(actionTileClass, className)} aria-label={`Plan a ride to ${cafe.name}`}>
          {tile}
        </Link>
      );
    }
  }

  if (recent.length === 0) {
    return (
      <Button asChild className={className}>
        <Link to={newTrip}>
          <Navigation className="mr-2 h-4 w-4" aria-hidden="true" />
          {compact ? "Plan a ride" : "Plan a ride here"}
        </Link>
      </Button>
    );
  }

  const [lng, lat] = cafe.lngLat!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {variant === "tile" ? (
          <button type="button" className={cn(actionTileClass, className)}>
            <Plus className="h-5 w-5" aria-hidden="true" />
            Add stop
          </button>
        ) : (
          <Button className={className}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            {label ?? "Add as stop"}
            <ChevronDown className="ml-1.5 h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Add to one of your trips</DropdownMenuLabel>
        {recent.map((t) => (
          <DropdownMenuItem key={t.id} asChild className="min-h-11">
            <Link to={addStopLink(t.id, { name: cafe.name, lat, lng, id: cafe.id })}>
              <MapIcon className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t.title || "Untitled trip"}</span>
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-11">
          <Link to={newTrip}>
            <Navigation className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
            New trip to this cafe
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default AddCafeStop;
