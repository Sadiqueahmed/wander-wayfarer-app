/**
 * "Rides going here" on a cafe page (R1.45f, cafe convoys): open rides to this
 * cafe ("Sunday breakfast ride"), with Going / Interested, and Start a cafe
 * ride. The ride itself is an ordinary open convoy (`destination_id` = the
 * cafe), so its page, WhatsApp link and Ride Together all come for free.
 */
import { Bike, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import ConvoyList from "@/components/community/ConvoyList";
import { useCafeConvoys } from "@/hooks/useConvoys";
import { cn } from "@/lib/utils";

interface Props {
  cafeId: string;
  cafeName: string;
  /** A closed-for-good cafe takes no new rides (the database refuses them too). */
  closed: boolean;
  onStart: () => void;
  className?: string;
}

const CafeRides = ({ cafeId, cafeName, closed, onStart, className }: Props) => {
  const { data: rides = [], isLoading } = useCafeConvoys(cafeId);
  if (closed && rides.length === 0) return null;

  return (
    <section id="rides" aria-labelledby={`rides-${cafeId}`} className={cn("scroll-mt-24", className)}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`rides-${cafeId}`} className="font-display text-xl text-foreground">
            {rides.length > 0 ? "Rides going here" : "Ride with others"}
          </h2>
          {rides.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {rides.length === 1 ? "1 ride planned" : `${rides.length} rides planned`}. Say you're going, or start your own.
            </p>
          )}
        </div>
        {!closed && rides.length > 0 && (
          <Button variant="outline" size="sm" onClick={onStart} className="h-11 shrink-0 gap-1.5 sm:h-9">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Start a ride
          </Button>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-40 w-full rounded-[1.25rem]" aria-label="Loading rides" />
      ) : rides.length > 0 ? (
        <ConvoyList convoys={rides} columns={1} />
      ) : (
        <div className="flex flex-col gap-3 rounded-[1.25rem] border border-dashed border-border bg-card p-4 sm:flex-row sm:items-center">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
            <Bike className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground">No cafe ride planned yet</p>
            <p className="text-sm text-muted-foreground">
              Pick a time and a meeting point, and riders heading to {cafeName} can join you. WhatsApp stays your chat.
            </p>
          </div>
          <Button onClick={onStart} className="h-11 shrink-0 gap-1.5">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Start a cafe ride
          </Button>
        </div>
      )}
    </section>
  );
};

export default CafeRides;
