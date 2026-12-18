/**
 * "Cafe stop" hint in the planner (R1.45e, mockup screen 4): one quiet dashed
 * row when an open, rider-confirmed cafe sits near the route. Add stop puts it
 * in route order as a daytime stop; × hides it for this trip.
 */
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Coffee, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouteCafe } from "@/hooks/useRouteCafe";
import { formatCafeTime } from "@/lib/cafes";
import type { LatLng } from "@/types";

interface Props {
  line: LatLng[] | undefined;
  stops: LatLng[];
  tripId: string | null | undefined;
  onAdd: (cafe: { id: string; name: string; address: string; lat: number; lng: number }) => void;
}

const RouteCafeHint = ({ line, stops, tripId, onAdd }: Props) => {
  const { hint, dismiss } = useRouteCafe(line, stops, tripId);
  if (!hint) return null;

  const { place, details, lat, lng, detourMinutes } = hint;
  const opens = formatCafeTime(details.opens_at);
  const add = () => {
    onAdd({ id: place.id, name: place.name, address: [place.location, place.state].filter(Boolean).join(", "), lat, lng });
    toast.success(`Added ${place.name}`, { description: "It's in your stops, in route order." });
  };

  return (
    <section
      aria-label="Cafe stop on your route"
      className="flex items-center gap-3 rounded-2xl border border-dashed border-brand/50 bg-brand/5 py-2 pl-3 pr-1 sm:pl-4"
    >
      <Coffee className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">Cafe stop</p>
        <p className="line-clamp-2 text-sm font-medium text-foreground">
          <Link to={`/explore/${place.slug}`} className="hover:underline">
            {place.name}
          </Link>
        </p>
        <p className="text-xs text-muted-foreground">
          <span className="font-mono tabular-nums">+{detourMinutes} min</span> detour
          {opens && ` · opens ${opens}`}
        </p>
      </div>
      <Button size="sm" variant="outline" className="h-11 shrink-0 bg-card px-3" onClick={add} aria-label="Add stop">
        <Plus className="h-4 w-4 sm:mr-1" aria-hidden="true" />
        <span className="sm:hidden">Add</span>
        <span className="hidden sm:inline">Add stop</span>
      </Button>
      <button
        type="button"
        onClick={() => dismiss(place.id)}
        aria-label="Hide cafe suggestion"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  );
};

export default RouteCafeHint;
