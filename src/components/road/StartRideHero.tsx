/**
 * The Ride tab's first thing (R1.57a): one big "Start my ride", or, while a
 * ride is on, "Back to your ride" with its name, time riding and riders.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Flag, Radio } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useCurrentLiveRideId, useLiveMembers, useLiveRide } from "@/hooks/useLiveRide";
import { ridingForText } from "@/lib/startRide";
import { cn } from "@/lib/utils";

const StartRideHero = ({ className }: { className?: string }) => {
  const { user } = useAuth();
  const current = useCurrentLiveRideId(user?.id);
  const ride = useLiveRide(current.data ?? null);
  const members = useLiveMembers(ride.data ? ride.data.id : null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!ride.data) return;
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [ride.data]);

  const r = ride.data;
  const riders = members.data?.length ?? 1;

  return (
    <Link
      to="/road/ride"
      data-testid="start-ride-hero"
      className={cn(
        "flex items-center gap-4 rounded-3xl p-4 transition-transform active:scale-[0.99] motion-reduce:transition-none",
        r ? "border-2 border-forest/50 bg-forest/10" : "bg-primary text-primary-foreground shadow-[0_10px_30px_-12px_rgba(0,0,0,.45)]",
        className,
      )}
    >
      <span
        className={cn(
          "flex h-14 w-14 shrink-0 items-center justify-center rounded-full",
          r ? "bg-forest text-white" : "bg-primary-foreground/15 text-primary-foreground",
        )}
      >
        {r ? <Radio className="h-6 w-6" aria-hidden="true" /> : <Flag className="h-6 w-6" aria-hidden="true" />}
      </span>
      <span className="min-w-0 flex-1">
        {r ? (
          <>
            <span className="block text-lg font-bold text-foreground">Back to your ride</span>
            <span className="block truncate text-sm text-muted-foreground">
              {r.title} · {ridingForText(r.startedAt, now)} · {riders} rider{riders === 1 ? "" : "s"}
            </span>
          </>
        ) : (
          <>
            <span className="block text-xl font-bold">Start my ride</span>
            <span className="block text-sm opacity-90">Solo or with your group. Family can follow, SOS is one tap away.</span>
          </>
        )}
      </span>
      <ArrowRight className={cn("h-6 w-6 shrink-0", r ? "text-forest" : "")} aria-hidden="true" />
    </Link>
  );
};

export default StartRideHero;
