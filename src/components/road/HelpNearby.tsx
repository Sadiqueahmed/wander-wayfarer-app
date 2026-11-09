/**
 * Riders who need help right now (P7.1): the live SOS list on /road, which
 * used to be visible only on the planner map in biker mode. Signed-in riders
 * can respond, get directions and chat with the rider once they respond.
 * Pushes for a new SOS link here.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { HandHelping, LocateFixed, MessageCircle, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/design";
import SosChatThread from "@/components/SosChatThread";
import { useAuth } from "@/hooks/useAuth";
import { useSosRequests, type SosRequest } from "@/hooks/useSosRequests";
import { distanceLabel, locateForSos, mapsLink, sosTypeLabel } from "@/lib/sos";

type Here = { lat: number; lng: number } | null;

/** The rider's position for distances, only if they've already allowed location (no prompt on page load). */
function useQuietLocation(): [Here, () => void] {
  const [here, setHere] = useState<Here>(null);
  const locate = () => {
    locateForSos().then(({ lat, lng }) => setHere({ lat, lng })).catch(() => setHere(null));
  };
  useEffect(() => {
    let cancelled = false;
    navigator.permissions
      ?.query({ name: "geolocation" as PermissionName })
      .then((status) => {
        if (!cancelled && status.state === "granted") locate();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return [here, locate];
}

interface SosCardProps {
  sos: SosRequest;
  here: Here;
  me: string;
  onRespond: (id: string) => void;
  responding: boolean;
}

const SosCard = ({ sos, here, me, onRespond, responding }: SosCardProps) => {
  const [chatOpen, setChatOpen] = useState(false);
  const imResponding = sos.responder_id === me;
  const taken = Boolean(sos.responder_id) && !imResponding;

  return (
    <li className="rounded-2xl border border-danger/25 bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">
            {sosTypeLabel(sos.sos_type)}
            <span className="font-normal text-muted-foreground"> · {sos.profile?.full_name || "A rider"}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {formatDistanceToNow(new Date(sos.created_at), { addSuffix: true })}
            {here && <> · {distanceLabel(here, sos)} away</>}
          </p>
        </div>
        {sos.responder_id && (
          <span className="shrink-0 rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
            {imResponding ? "You're responding" : "Someone's responding"}
          </span>
        )}
      </div>
      {sos.message && <p className="mt-2 rounded-lg bg-muted p-2.5 text-sm text-foreground">“{sos.message}”</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm" className="h-10">
          <a href={mapsLink(sos.lat, sos.lng)} target="_blank" rel="noreferrer">
            <Navigation className="h-4 w-4" aria-hidden="true" />
            Directions
          </a>
        </Button>
        {!sos.responder_id && (
          <Button
            size="sm"
            className="h-10"
            onClick={() => onRespond(sos.id)}
            disabled={responding}
          >
            <HandHelping className="h-4 w-4" aria-hidden="true" />
            I can help
          </Button>
        )}
        {imResponding && (
          <Button size="sm" variant="secondary" className="h-10" onClick={() => setChatOpen((v) => !v)} aria-expanded={chatOpen}>
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            {chatOpen ? "Hide chat" : "Chat with rider"}
          </Button>
        )}
      </div>
      {taken && <p className="mt-2 text-xs text-muted-foreground">Another rider is on the way. You can still go if you're close.</p>}
      {imResponding && chatOpen && <SosChatThread sosId={sos.id} requesterId={sos.user_id} />}
    </li>
  );
};

const SignedInList = ({ me }: { me: string }) => {
  const { sosQuery, respondToSos } = useSosRequests();
  const [here, locate] = useQuietLocation();

  const list = useMemo(() => {
    const active = (sosQuery.data ?? []).filter((s) => s.is_active && s.user_id !== me);
    if (!here) return active;
    return [...active].sort((a, b) => distanceSort(here, a) - distanceSort(here, b));
  }, [sosQuery.data, here, me]);

  if (sosQuery.isLoading) return <Skeleton className="h-32 w-full rounded-2xl" />;
  if (sosQuery.isError)
    return <p className="text-sm text-muted-foreground">Couldn't load live SOS alerts. Check your connection and refresh.</p>;
  if (list.length === 0)
    return (
      <EmptyState
        icon={HandHelping}
        title="Nobody needs help right now"
        description="When a rider sends an SOS, it shows here and riders nearby get an alert."
      />
    );

  return (
    <div className="space-y-3">
      {!here && (
        <Button variant="ghost" size="sm" onClick={locate} className="h-9 px-2 text-muted-foreground">
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          Show distances from me
        </Button>
      )}
      <ul className="grid gap-3 md:grid-cols-2">
        {list.map((sos) => (
          <SosCard
            key={sos.id}
            sos={sos}
            here={here}
            me={me}
            onRespond={(id) => respondToSos.mutate(id)}
            responding={respondToSos.isPending}
          />
        ))}
      </ul>
    </div>
  );
};

function distanceSort(here: { lat: number; lng: number }, s: SosRequest) {
  const dLat = s.lat - here.lat;
  const dLng = (s.lng - here.lng) * Math.cos((here.lat * Math.PI) / 180);
  return dLat * dLat + dLng * dLng;
}

const HelpNearby = () => {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Skeleton className="h-32 w-full rounded-2xl" />;
  if (!user)
    return (
      <EmptyState
        icon={HandHelping}
        title="Sign in to see riders who need help"
        description="Live SOS alerts include a rider's exact location, so they're shown only to signed-in riders."
        action={{ label: "Sign in", to: `/auth?redirect=${encodeURIComponent(`${pathname}#help-nearby`)}` }}
      />
    );
  return <SignedInList me={user.id} />;
};

export default HelpNearby;
