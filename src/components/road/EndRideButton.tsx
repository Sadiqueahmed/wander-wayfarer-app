/**
 * End ride / Leave ride in Ride Mode's header (R1.57b), always in reach. A
 * second tap within 5 s confirms, as before; the leader's ends it for everyone.
 * (R1.57c turns this into the safe arrival sheet.)
 */
import { useEffect, useRef, useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLeaveLiveRide } from "@/hooks/useLiveRide";
import { liveRideErrorMessage } from "@/lib/liveRide";
import { buzz } from "@/lib/native/haptics";
import { cn } from "@/lib/utils";

const EndRideButton = ({ rideId, isOwner, className }: { rideId: string; isOwner: boolean; className?: string }) => {
  const leave = useLeaveLiveRide();
  const [confirm, setConfirm] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <Button
      type="button"
      variant={confirm ? "destructive" : "outline"}
      className={cn("h-12 rounded-full px-4 text-base desk:h-11", className)}
      disabled={leave.isPending}
      aria-live="polite"
      onClick={() => {
        buzz("tap");
        if (!confirm) {
          setConfirm(true);
          timer.current = window.setTimeout(() => setConfirm(false), 5000);
          return;
        }
        window.clearTimeout(timer.current);
        leave.mutate(
          { id: rideId, end: isOwner },
          {
            onSuccess: () => toast.success(isOwner ? "Ride ended. Everyone's positions are deleted." : "You've left the ride."),
            onError: (e) => {
              setConfirm(false);
              toast.error(liveRideErrorMessage(e));
            },
          },
        );
      }}
    >
      {leave.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LogOut className="h-4 w-4" aria-hidden="true" />}
      {confirm ? "Tap to confirm" : isOwner ? "End ride" : "Leave"}
    </Button>
  );
};

export default EndRideButton;
