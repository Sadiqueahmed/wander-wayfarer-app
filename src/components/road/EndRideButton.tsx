/**
 * End ride in Ride Mode's header (R1.57b), always in reach. R1.57c: it opens
 * the end-of-ride sheet, which leads with "I've arrived safe" (family's watch
 * page and the group see it) and keeps "end / leave without arriving" below.
 *
 * The leader who arrives while others are still on the road stays in the ride
 * (they see the group come in); it ends by itself when the last one arrives,
 * or with "End ride for everyone".
 */
import { useState } from "react";
import { CheckCircle2, Loader2, LogOut } from "lucide-react";
import { Sheet } from "@/components/design";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useLiveArrivals, useLiveMembers, useLiveRide } from "@/hooks/useLiveRide";
import { useFinishRide } from "@/hooks/useSafeArrival";
import { useWatchLinks } from "@/hooks/useTellHome";
import { buzz } from "@/lib/native/haptics";
import type { Fix } from "@/lib/ride";
import { arrivalPlace, arrivalTarget } from "@/lib/safeArrival";
import { cn } from "@/lib/utils";

const EndRideButton = ({ rideId, isOwner, fix, className }: { rideId: string; isOwner: boolean; fix: Fix | null; className?: string }) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const ride = useLiveRide(rideId);
  const members = useLiveMembers(rideId);
  const arrivals = useLiveArrivals(rideId);
  const links = useWatchLinks(user?.id);
  const finish = useFinishRide(ride.data, isOwner);

  const arrivedIds = new Set((arrivals.data ?? []).map((a) => a.userId));
  const iArrived = Boolean(user && arrivedIds.has(user.id));
  const stillRiding = (members.data ?? []).filter((m) => m.userId !== user?.id && !arrivedIds.has(m.userId));
  const target = ride.data ? arrivalTarget(ride.data) : null;
  const place = arrivalPlace(fix, target);
  const familyCount = links.data?.length ?? 0;
  const group = (members.data?.length ?? 1) > 1;

  const told = [
    familyCount > 0 ? (familyCount === 1 ? `${links.data![0].label}'s link shows "Arrived safe"` : `your ${familyCount} family links show "Arrived safe"`) : null,
    group ? "your group sees you're in" : null,
  ].filter((x): x is string => Boolean(x));
  const toldText = told.length > 0 ? `${told.join(", and ")}.`.replace(/^./, (c) => c.toUpperCase()) : null;

  const close = () => setOpen(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn("h-12 rounded-full px-4 text-base desk:h-11", className)}
        onClick={() => {
          buzz("tap");
          setOpen(true);
        }}
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        {iArrived ? "End" : isOwner ? "End ride" : "Leave"}
      </Button>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={iArrived ? "You've arrived" : "End your ride"}
        description={
          iArrived
            ? `${stillRiding.length === 1 ? "1 rider is" : `${stillRiding.length} riders are`} still on the road. The ride ends by itself when they arrive.`
            : "Tell home you're in, or just stop."
        }
      >
        <div className="space-y-4 pb-2" data-testid="end-ride-sheet">
          {!iArrived && (
            <div className="space-y-2">
              <Button
                type="button"
                className="h-auto min-h-14 w-full whitespace-normal bg-forest py-3 text-lg text-white hover:bg-forest/90"
                disabled={finish.busy || !ride.data}
                onClick={() => finish.arriveSafe(place, close)}
              >
                {finish.busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-6 w-6" aria-hidden="true" />}
                {place ? `I've arrived safe at ${place}` : "I've arrived safe"}
              </Button>
              <p className="text-sm text-muted-foreground">
                {toldText ?? "No one at home has a link yet: make one in Tell home, or text them from the summary."}{" "}
                {isOwner && stillRiding.length > 0
                  ? `The ride stays on for the ${stillRiding.length === 1 ? "1 rider" : `${stillRiding.length} riders`} still on the road, so you see them come in.`
                  : "Your location stops being shared."}
              </p>
            </div>
          )}

          {iArrived && stillRiding.length > 0 && (
            <ul className="space-y-1 rounded-2xl bg-muted px-3 py-2.5 text-base text-foreground">
              {stillRiding.map((m) => (
                <li key={m.userId} className="break-words">
                  {m.name} <span className="text-muted-foreground">· still riding</span>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-1.5 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              className="h-12 w-full text-base"
              disabled={finish.busy || !ride.data}
              onClick={() => finish.endWithout(close)}
            >
              {isOwner ? (stillRiding.length > 0 ? "End ride for everyone" : "End without arriving") : "Leave without arriving"}
            </Button>
            {!iArrived && (
              <p className="text-xs text-muted-foreground">
                Family see you're no longer riding, not that you've arrived.
                {isOwner && stillRiding.length > 0 ? " Everyone's sharing stops." : ""}
              </p>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
};

export default EndRideButton;
