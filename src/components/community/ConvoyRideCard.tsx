/**
 * Ride to the festival, step 3: the convoy page's "Ride day" card. On the
 * day, an organiser starts a Ride Together ride from the convoy's route and
 * going riders join it with one tap. Everyone else never sees this card, and
 * the database never tells them a ride is on.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Radio } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useConvoyLive, useJoinConvoyRide, useStartConvoyRide } from "@/hooks/useConvoys";
import { RIDE_OPENS_HOURS, rideOpensAt, rideWindow } from "@/lib/community/convoys";
import { liveRideErrorMessage } from "@/lib/liveRide";

interface Props {
  convoy: { id: string; title: string; event_date: string; end_date: string | null };
  userId: string;
  canManage: boolean;
  going: boolean;
  hasRoute: boolean;
  /** Going riders other than you, for the confirm text. */
  othersGoing: number;
}

const opensLabel = (eventDate: string) =>
  rideOpensAt(eventDate).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

export default function ConvoyRideCard({ convoy: c, userId, canManage, going, hasRoute, othersGoing }: Props) {
  const navigate = useNavigate();
  const when = rideWindow(c);
  const live = useConvoyLive(c.id, userId, canManage || going);
  const start = useStartConvoyRide();
  const join = useJoinConvoyRide();
  const [confirming, setConfirming] = useState(false);

  const ride = live.data ?? null;
  if (!canManage && !going) return null;
  if (!ride && when === "over") return null;

  const toRideMode = () => navigate("/road/ride");
  const fail = (e: unknown) => toast.error(liveRideErrorMessage(e));

  const onStart = () =>
    start.mutate(c.id, {
      onSuccess: (r) => {
        toast.success(
          r.started
            ? "The ride is on. Going riders have been told. Keep Ride Mode open while you ride."
            : "The ride was already on. You've joined it.",
        );
        toRideMode();
      },
      onError: fail,
    });

  const onJoin = () =>
    join.mutate(c.id, {
      onSuccess: () => {
        toast.success("You've joined the ride. Keep this screen open while you ride.");
        toRideMode();
      },
      onError: fail,
    });

  let body: React.ReactNode;
  if (ride) {
    const riders = `${ride.riders} ${ride.riders === 1 ? "rider" : "riders"} on the map`;
    body = ride.joined ? (
      <>
        <p className="mb-3 text-sm text-muted-foreground">You're in the ride · {riders}.</p>
        <Button onClick={toRideMode} className="w-full">
          Open Ride Mode
        </Button>
      </>
    ) : (
      <>
        <p className="mb-3 text-sm text-muted-foreground">
          The convoy is on the road · {riders}. Join to see each other on the route.
        </p>
        <Button onClick={onJoin} disabled={join.isPending} className="w-full gap-1.5">
          {join.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Join the ride
        </Button>
      </>
    );
  } else if (canManage) {
    body = !hasRoute ? (
      <p className="text-sm text-muted-foreground">
        Add a route from Edit the plan. On the day you can start the ride from it, and going riders join with one tap.
      </p>
    ) : when === "early" ? (
      <p className="text-sm text-muted-foreground">
        On the day, start the ride here and going riders join with one tap. It opens {RIDE_OPENS_HOURS} hours before
        departure, from {opensLabel(c.event_date)}.
      </p>
    ) : (
      <>
        <p className="mb-3 text-sm text-muted-foreground">
          Start when you're ready to leave. Going riders get a notification and join with one tap.
        </p>
        <Button onClick={() => setConfirming(true)} disabled={start.isPending} className="w-full gap-1.5">
          {start.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Start the ride
        </Button>
      </>
    );
  } else {
    body = (
      <p className="text-sm text-muted-foreground">
        {when === "early"
          ? "On the day, the organiser starts the ride here and you join with one tap. You'll get a notification."
          : "Waiting for the organiser to start the ride. You'll get a notification."}
      </p>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5" aria-live="polite">
      <h2 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        <Radio className={`h-4 w-4 ${ride ? "text-primary" : ""}`} aria-hidden="true" />
        {ride ? "On the road now" : "Ride day"}
      </h2>
      {body}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Start the ride now?</AlertDialogTitle>
            <AlertDialogDescription>
              {othersGoing > 0
                ? `${othersGoing} going ${othersGoing === 1 ? "rider gets" : "riders get"} a notification to join. `
                : ""}
              Riders in the ride see each other's latest position on the route until you end it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not yet</AlertDialogCancel>
            <AlertDialogAction onClick={onStart}>Start the ride</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
