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

interface Props {
  cafe: { id: string; name: string; lngLat: [number, number] | null };
}

const AddCafeStop = ({ cafe }: Props) => {
  const { trips } = useTrips();
  const newTrip = planLink({ to: cafe.name, lng: cafe.lngLat?.[0], lat: cafe.lngLat?.[1] });
  const recent = cafe.lngLat ? trips.slice(0, 5) : [];

  if (recent.length === 0) {
    return (
      <Button asChild>
        <Link to={newTrip}>
          <Navigation className="mr-2 h-4 w-4" aria-hidden="true" />
          Plan a ride here
        </Link>
      </Button>
    );
  }

  const [lng, lat] = cafe.lngLat!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
          Add as stop
          <ChevronDown className="ml-1.5 h-4 w-4" aria-hidden="true" />
        </Button>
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
