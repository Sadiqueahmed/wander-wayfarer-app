/**
 * /ride/join/:code (P7.6a): the invite link for "Ride together". Signed-out
 * riders are sent to sign in and back (ProtectedRoute); then this joins the
 * ride and opens Ride Mode.
 */
import { useEffect, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { useJoinLiveRide } from "@/hooks/useLiveRide";
import { JOIN_CODE_RE, liveRideErrorMessage, normalizeCode } from "@/lib/liveRide";

const JoinRide = () => {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const join = useJoinLiveRide();
  const clean = normalizeCode(code);
  const valid = JOIN_CODE_RE.test(clean);
  const tried = useRef(false);

  useEffect(() => {
    if (!valid || tried.current) return;
    tried.current = true;
    join.mutate(clean, {
      onSuccess: () => {
        toast.success("You've joined the ride. Keep this screen open while you ride.");
        navigate("/road/ride", { replace: true });
      },
    });
  }, [valid, clean, join, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <SEO title="Join a ride — Ridgeloom" description="Join a group ride and see each other on the route." />
      <div className="w-full max-w-sm space-y-4 text-center">
        <Users className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
        {!valid ? (
          <p className="text-base text-foreground">That invite link isn't right. Ask the rider for their 6-character code.</p>
        ) : join.isError ? (
          <p className="text-base text-foreground" role="alert">
            {liveRideErrorMessage(join.error)}
          </p>
        ) : (
          <p className="flex items-center justify-center gap-2 text-base text-foreground">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Joining ride {clean}…
          </p>
        )}
        {(!valid || join.isError) && (
          <Button asChild className="h-12 w-full text-base">
            <Link to="/road/ride">Open Ride Mode</Link>
          </Button>
        )}
      </div>
    </div>
  );
};

export default JoinRide;
