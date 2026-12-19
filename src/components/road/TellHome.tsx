/**
 * "Tell home" in Ride Mode (P7.6b): private family links that show where the
 * rider is while they're on a live ride, quick check-ins, and "Text home my
 * location" for when there's SMS signal but no data.
 *
 * Family see only this rider (never the group), and only during a live ride;
 * check-ins and positions are deleted when the ride ends. Links can be stopped
 * at any time.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Home, Loader2, MessageSquareText, Send, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import RideCardTitle from "./RideCardTitle";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useCurrentLiveRideId, useLiveMembers, useLiveRide } from "@/hooks/useLiveRide";
import { useAddCheckin, useCreateWatchLink, useLiveCheckins, useRevokeWatchLink, useWatchLinks, type WatchLink } from "@/hooks/useTellHome";
import { haversineKm } from "@/lib/geo/corridor";
import { lastSeenText, liveRideErrorMessage } from "@/lib/liveRide";
import type { Fix } from "@/lib/ride";
import { CHECKIN_MAX, CHECKIN_PRESETS, LABEL_MAX, homeSmsHref, reachedText, watchLink } from "@/lib/tellHome";

/** A stop this close counts as "reached". */
const REACHED_KM = 1.5;

const shareLink = async (l: WatchLink, name: string) => {
  const url = watchLink(l.token);
  const text = `${name ? `${name} is` : "I'm"} riding. See where I am while I ride (Ridgeloom):`;
  try {
    if (navigator.share) {
      await navigator.share({ title: "Where I am", text, url });
      return;
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast.success(`Link for ${l.label} copied`);
  } catch {
    /* share sheet closed */
  }
};

const FamilyLinks = ({ userId, myName }: { userId: string; myName: string }) => {
  const links = useWatchLinks(userId);
  const create = useCreateWatchLink(userId);
  const revoke = useRevokeWatchLink(userId);
  const [label, setLabel] = useState("");

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">Family links</p>
      {(links.data ?? []).length > 0 && (
        <ul className="divide-y divide-border rounded-2xl border border-border">
          {links.data!.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2 px-3 py-2">
              <span className="min-w-0 break-words text-foreground">{l.label}</span>
              <span className="flex shrink-0 gap-1">
                <Button type="button" variant="outline" size="sm" className="h-10" onClick={() => void shareLink(l, myName)}>
                  {typeof navigator !== "undefined" && "share" in navigator ? <Share2 className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                  Send
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-10 text-muted-foreground"
                  aria-label={`Stop ${l.label}'s link`}
                  disabled={revoke.isPending}
                  onClick={() =>
                    revoke.mutate(l.id, {
                      onSuccess: () => toast.success(`${l.label}'s link no longer works`),
                      onError: (e) => toast.error(liveRideErrorMessage(e)),
                    })
                  }
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Stop
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const v = label.trim();
          if (!v) return;
          create.mutate(v, {
            onSuccess: () => {
              setLabel("");
              toast.success(`Link for ${v} made. Tap Send to share it.`);
            },
            onError: (err) => toast.error(liveRideErrorMessage(err)),
          });
        }}
      >
        <Input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          maxLength={LABEL_MAX}
          placeholder="Who is it for? e.g. Mum"
          aria-label="Who the family link is for"
          className="h-11 flex-1"
        />
        <Button type="submit" variant="secondary" className="h-11" disabled={!label.trim() || create.isPending}>
          {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Make link"}
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">
        Anyone with a link sees where you are while you're on a live ride, and your check-ins. Not your group, and nothing
        between rides. Share it only with people you trust; stop a link any time.
      </p>
    </div>
  );
};

const CheckIns = ({ rideId, userId, fix }: { rideId: string; userId: string; fix: Fix | null }) => {
  const ride = useLiveRide(rideId);
  const members = useLiveMembers(rideId);
  const checkins = useLiveCheckins(rideId);
  const add = useAddCheckin(rideId);
  const [text, setText] = useState("");

  const reached = useMemo(() => {
    if (!fix || !ride.data) return null;
    const near = ride.data.stops
      .map((s) => ({ s, km: haversineKm(fix, s) }))
      .filter((x) => x.km <= REACHED_KM)
      .sort((a, b) => a.km - b.km)[0];
    return near ? reachedText(near.s.name) : null;
  }, [fix, ride.data]);

  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]));
  const send = (t: string) =>
    add.mutate(
      { text: t, lat: fix?.lat, lng: fix?.lng },
      { onSuccess: () => toast.success("Check-in sent"), onError: (e) => toast.error(liveRideErrorMessage(e)) },
    );

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">Check in</p>
      <div className="flex flex-wrap gap-2">
        {[...(reached ? [reached] : []), ...CHECKIN_PRESETS].map((t) => (
          <Button
            key={t}
            type="button"
            variant="outline"
            className="h-auto min-h-11 max-w-full whitespace-normal break-words py-2 text-left leading-snug"
            disabled={add.isPending}
            onClick={() => send(t)}
          >
            {t}
          </Button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          send(text.trim());
          setText("");
        }}
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={CHECKIN_MAX}
          placeholder="Or write one"
          aria-label="Write a check-in"
          className="h-11 flex-1"
        />
        <Button type="submit" variant="secondary" className="h-11" aria-label="Send check-in" disabled={!text.trim() || add.isPending}>
          <Send className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>
      {(checkins.data ?? []).length > 0 && (
        <ul className="space-y-1 text-sm">
          {checkins.data!.slice(0, 5).map((c) => (
            <li key={c.id} className="flex justify-between gap-3">
              <span className="min-w-0 break-words text-foreground">
                <span className="font-medium">{c.user_id === userId ? "You" : names.get(c.user_id) ?? "A rider"}:</span> {c.text}
              </span>
              <span className="shrink-0 text-muted-foreground">
                {lastSeenText((Date.now() - Date.parse(c.created_at)) / 60_000).replace("Last seen ", "")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const TellHome = ({ fix }: { fix: Fix | null }) => {
  const { user } = useAuth();
  const current = useCurrentLiveRideId(user?.id);
  const fullName = typeof user?.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";
  const myName = fullName.trim().split(/\s+/)[0] ?? "";

  if (!user) return null;
  const rideId = current.data ?? null;

  return (
    <section aria-label="Tell home" className="ride-card space-y-4 rounded-3xl p-4 sm:p-5">
      <RideCardTitle icon={Home} tone="home">
        Tell home
      </RideCardTitle>

      {rideId ? (
        <CheckIns rideId={rideId} userId={user.id} fix={fix} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Family see where you are while you're on a live ride. Start one above, even riding alone. Check-ins work during a
          ride.
        </p>
      )}

      <FamilyLinks userId={user.id} myName={myName} />

      <div className="space-y-1.5 border-t border-border pt-4">
        {fix ? (
          <Button asChild variant="outline" className="h-12 w-full text-base">
            <a href={homeSmsHref(fix.lat, fix.lng)}>
              <MessageSquareText className="h-5 w-5" aria-hidden="true" />
              Text home my location
            </a>
          </Button>
        ) : (
          <Button type="button" variant="outline" className="h-12 w-full text-base" disabled>
            <MessageSquareText className="h-5 w-5" aria-hidden="true" />
            Text home my location (finding you…)
          </Button>
        )}
        <p className="text-xs text-muted-foreground">
          Opens your messages with a map link. SMS often gets through where data doesn't. Emergency?{" "}
          <Link to="/road#sos" className="underline underline-offset-2">
            Use SOS
          </Link>{" "}
          or call 112.
        </p>
      </div>
    </section>
  );
};

export default TellHome;
