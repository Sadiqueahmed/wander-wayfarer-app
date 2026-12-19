/**
 * Start my ride (R1.57a): the one place a ride begins, at the top of Ride Mode
 * when the rider isn't in a ride yet.
 *
 * 1. Where to: a saved trip (one list: trips on the server and trips saved on
 *    this phone, shown as one row when they're the same trip), or "Just ride"
 *    with an optional destination.
 * 2. Who: Solo or With my group. A group ride opens the invite right after it
 *    starts; a solo ride can still invite later.
 * 3. Tell home: family links follow every ride; one tap makes the first one.
 * 4. Arrive by: suggested from the trip's riding time, optional.
 * Then one Start ride button; "Have a code?" joins someone else's ride.
 *
 * Picking a trip also picks its offline data for what's-ahead (onPackChange),
 * so it works with no signal even before a ride starts.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Flag, Home, Loader2, MapPin, Route, User, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import PlacesAutocomplete from "@/components/planner/PlacesAutocomplete";
import { useBeginRide, useJoinLiveRide, useRideableTrips } from "@/hooks/useLiveRide";
import { useSavedTrips } from "@/hooks/useRideData";
import { useCreateWatchLink, useWatchLinks } from "@/hooks/useTellHome";
import { JOIN_CODE_RE, liveRideErrorMessage, normalizeCode } from "@/lib/liveRide";
import { buzz } from "@/lib/native/haptics";
import { shortName } from "@/lib/route-intel/landmarks";
import { shareRideInvite, shareWatchLink } from "@/lib/rideShare";
import { arriveByFor, arriveByFrom, arriveByLabel, rideTitleFor, toTimeInput, tripChoices, type TripChoice } from "@/lib/startRide";
import { cn } from "@/lib/utils";

type Where = "trip" | "free";
type Who = "solo" | "group";

const WHO_KEY = "tw-ride-who";
const readWho = (): Who => {
  try {
    return localStorage.getItem(WHO_KEY) === "group" ? "group" : "solo";
  } catch {
    return "solo";
  }
};

/** Trips shown before "Show all". */
const FIRST_TRIPS = 4;

interface Props {
  userId: string;
  myName: string;
  online: boolean;
  /** The offline pack picked (or "" for none): Ride Mode reads what's ahead from it. */
  packId: string;
  onPackChange: (packId: string) => void;
  /** A ride was started or joined. */
  onStarted?: () => void;
}

/** A big two-way choice: two buttons, one pressed. */
const Choice = <T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; text: string; icon: typeof User }>;
  onChange: (v: T) => void;
}) => (
  <div role="group" aria-label={label} className="grid grid-cols-2 gap-2">
    {options.map((o) => {
      const on = o.value === value;
      return (
        <button
          key={o.value}
          type="button"
          aria-pressed={on}
          onClick={() => {
            buzz("tap");
            onChange(o.value);
          }}
          className={cn(
            "flex h-12 items-center justify-center gap-2 rounded-2xl border-2 text-base font-semibold transition-colors",
            on ? "border-primary bg-primary/10 text-foreground" : "border-border bg-background text-muted-foreground hover:text-foreground",
          )}
        >
          <o.icon className="h-5 w-5" aria-hidden="true" />
          {o.text}
        </button>
      );
    })}
  </div>
);

const StepTitle = ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) =>
  htmlFor ? (
    <label htmlFor={htmlFor} className="block text-sm font-semibold text-foreground">
      {children}
    </label>
  ) : (
    <p className="text-sm font-semibold text-foreground">{children}</p>
  );

const StartRidePanel = ({ userId, myName, online, packId, onPackChange, onStarted }: Props) => {
  const server = useRideableTrips(userId);
  const packs = useSavedTrips();
  const links = useWatchLinks(userId);
  const createLink = useCreateWatchLink(userId);
  const begin = useBeginRide();
  const join = useJoinLiveRide();

  // Offline, the server list can't load: the trips saved on this phone still show.
  const choices = useMemo(() => tripChoices(server.data ?? [], packs.data ?? []), [server.data, packs.data]);
  const loadingTrips = (server.isLoading && online) || packs.isLoading;

  const [where, setWhere] = useState<Where>("trip");
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [destText, setDestText] = useState("");
  const [dest, setDest] = useState<{ name: string; lat: number; lng: number } | null>(null);
  const [who, setWho] = useState<Who>(readWho);
  const [arriveText, setArriveText] = useState("");
  const [arriveTouched, setArriveTouched] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState("");
  const clean = normalizeCode(code);

  // First pick: the trip whose offline data is already chosen (a trip's Start ride), else the newest.
  useEffect(() => {
    if (pickedKey || loadingTrips) return;
    if (choices.length === 0) {
      setWhere("free");
      return;
    }
    const fromPack = packId ? choices.find((c) => c.packId === packId) : undefined;
    setPickedKey((fromPack ?? choices[0]).key);
  }, [choices, loadingTrips, packId, pickedKey]);

  const picked: TripChoice | null = where === "trip" ? (choices.find((c) => c.key === pickedKey) ?? null) : null;

  // What's ahead follows the picked trip's offline data (or none for "Just ride").
  const pickedPack = picked?.packId ?? "";
  useEffect(() => {
    if (pickedKey === null && where === "trip") return;
    if (pickedPack !== packId) onPackChange(pickedPack);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follow the pick only, not the parent's echo
  }, [pickedPack, where, pickedKey]);

  // "Arrive by": suggested from the trip's riding time until the rider types their own.
  useEffect(() => {
    if (arriveTouched) return;
    const at = arriveByFor(picked?.durationMin ?? null);
    setArriveText(at ? toTimeInput(at) : "");
  }, [picked?.durationMin, arriveTouched]);
  const arriveAt = arriveText ? arriveByFrom(arriveText) : null;
  const arriveBad = Boolean(arriveText) && !arriveAt;

  const title = rideTitleFor(picked, dest?.name ?? null);
  const visible = showAll ? choices : choices.slice(0, FIRST_TRIPS);
  const linkCount = links.data?.length ?? 0;

  const pickWho = (w: Who) => {
    setWho(w);
    try {
      localStorage.setItem(WHO_KEY, w);
    } catch {
      /* private mode */
    }
  };

  const addFamilyLink = () => {
    createLink.mutate("Family", {
      onSuccess: (token) => void shareWatchLink(token, "Family", myName),
      onError: (e) => toast.error(liveRideErrorMessage(e)),
    });
  };

  const start = () => {
    if (arriveBad) return;
    buzz("tap");
    begin.mutate(
      {
        tripId: picked?.serverTripId ?? null,
        title,
        dest: where === "free" ? dest : null,
        expectedAt: arriveAt,
      },
      {
        onError: (e) => toast.error(liveRideErrorMessage(e)),
        onSuccess: (r) => {
          buzz("light");
          if (who === "group") {
            toast.success(`Ride started. Your code is ${r.join_code}.`);
            void shareRideInvite(title, r.join_code);
          } else {
            toast.success("Ride started. Ride safe.");
          }
          onStarted?.();
        },
      },
    );
  };

  return (
    <section aria-labelledby="start-ride-title" className="space-y-5 rounded-3xl border border-primary/30 bg-card p-4 sm:p-5" data-testid="start-ride">
      <h2 id="start-ride-title" className="font-display text-2xl text-foreground">
        Start my ride
      </h2>

      {/* 1. Where to */}
      <div className="space-y-2.5">
        <StepTitle>Where to?</StepTitle>
        <Choice<Where>
          label="Where to"
          value={where}
          onChange={setWhere}
          options={[
            { value: "trip", text: "Saved trip", icon: Route },
            { value: "free", text: "Just ride", icon: MapPin },
          ]}
        />
        {where === "trip" ? (
          loadingTrips ? (
            <Skeleton className="h-[4.5rem] w-full rounded-2xl" />
          ) : choices.length === 0 ? (
            <p className="rounded-2xl bg-muted px-3 py-3 text-sm text-muted-foreground">
              No saved trips yet.{" "}
              <Link to="/plan" className="font-medium text-primary underline underline-offset-2">
                Plan a trip
              </Link>{" "}
              to follow its route, or pick Just ride.
            </p>
          ) : (
            <>
              <ul role="radiogroup" aria-label="Your trips" className="space-y-2">
                {visible.map((c) => {
                  const on = c.key === pickedKey;
                  return (
                    <li key={c.key}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => {
                          buzz("tap");
                          setPickedKey(c.key);
                        }}
                        className={cn(
                          "flex min-h-[4rem] w-full items-center gap-3 rounded-2xl border-2 px-3 py-2.5 text-left transition-colors",
                          on ? "border-primary bg-primary/10" : "border-border bg-background",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                            on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                          )}
                          aria-hidden="true"
                        >
                          {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-base font-semibold text-foreground">{c.title}</span>
                          <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                            {c.route && c.route.replace(" → ", " to ") !== c.title && <span className="truncate">{c.route}</span>}
                            {c.packId ? (
                              <span className="text-forest">Saved offline</span>
                            ) : (
                              <span>Not saved offline</span>
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {choices.length > FIRST_TRIPS && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="inline-flex h-11 items-center gap-1 text-sm font-medium text-primary"
                  aria-expanded={showAll}
                >
                  {showAll ? "Show fewer" : `Show all ${choices.length} trips`}
                  <ChevronDown className={cn("h-4 w-4 transition-transform", showAll && "rotate-180")} aria-hidden="true" />
                </button>
              )}
              {picked && !picked.serverTripId && (
                <p className="text-sm text-muted-foreground">This trip is only on this phone, so your group and family won't see its route.</p>
              )}
              {picked && picked.serverTripId && !picked.packId && (
                <p className="text-sm text-muted-foreground">Save it for offline in its trip tools before you lose signal.</p>
              )}
            </>
          )
        ) : (
          <div className="space-y-1.5">
            <PlacesAutocomplete
              inputId="ride-destination"
              value={destText}
              onChange={(v) => {
                setDestText(v);
                if (dest && v !== dest.name) setDest(null);
              }}
              onPlaceSelect={(p) => {
                const name = shortName(p.address) || p.address;
                setDest({ name, lat: p.lat, lng: p.lng });
                setDestText(name);
              }}
              placeholder="Where are you riding? (optional)"
            />
            <p className="text-sm text-muted-foreground">
              {dest ? `Your group and family see you're riding to ${dest.name}.` : "Leave it empty to just ride. What's ahead follows your direction."}
            </p>
          </div>
        )}
      </div>

      {/* 2. Who */}
      <div className="space-y-2.5">
        <StepTitle>Who's riding?</StepTitle>
        <Choice<Who>
          label="Who's riding"
          value={who}
          onChange={pickWho}
          options={[
            { value: "solo", text: "Solo", icon: User },
            { value: "group", text: "With my group", icon: Users },
          ]}
        />
        <p className="text-sm text-muted-foreground">
          {who === "group"
            ? "You get a code to send your group. They see each other on the map, who's behind and who's stopped."
            : "Just you. You can still invite riders once you're on the road."}
        </p>
      </div>

      {/* 3. Tell home */}
      <div className="flex items-center gap-3 rounded-2xl bg-muted px-3 py-3">
        <Home className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm text-foreground">
          {links.isLoading
            ? "Checking your family links…"
            : linkCount > 0
              ? `Family can follow this ride (${linkCount} link${linkCount === 1 ? "" : "s"}).`
              : "Let family see where you are while you ride."}
        </p>
        {!links.isLoading && linkCount === 0 && (
          <Button type="button" variant="outline" className="h-11 shrink-0" onClick={addFamilyLink} disabled={!online || createLink.isPending}>
            {createLink.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Send a link
          </Button>
        )}
      </div>

      {/* 4. Arrive by */}
      <div className="space-y-1.5">
        <StepTitle htmlFor="ride-arrive-by">
          Arrive by <span className="font-normal text-muted-foreground">(optional)</span>
        </StepTitle>
        <div className="flex items-center gap-2">
          {/* The phone's own time box brings its clock icon and picker. */}
          <div className="flex-1">
            <Input
              id="ride-arrive-by"
              type="time"
              value={arriveText}
              onChange={(e) => {
                setArriveTouched(true);
                setArriveText(e.target.value);
              }}
              className="h-12 text-base"
              aria-invalid={arriveBad}
              aria-describedby="ride-arrive-hint"
            />
          </div>
          {arriveText && (
            <Button
              type="button"
              variant="ghost"
              className="h-12 w-12 shrink-0 p-0"
              aria-label="Clear arrival time"
              onClick={() => {
                setArriveTouched(true);
                setArriveText("");
              }}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Button>
          )}
        </div>
        <p id="ride-arrive-hint" className={cn("text-sm", arriveBad ? "text-danger" : "text-muted-foreground")}>
          {arriveBad
            ? "Pick a time in the next 3 days."
            : arriveAt
              ? `${arriveByLabel(arriveAt)}. ${arriveTouched ? "" : "From the trip's riding time, with stops. "}We'll ask if you've arrived safe.`
              : "Set one and we'll ask if you've arrived safe."}
        </p>
      </div>

      <div className="space-y-2">
        <Button type="button" className="h-14 w-full rounded-2xl text-lg font-bold" onClick={start} disabled={!online || begin.isPending || arriveBad || loadingTrips}>
          {begin.isPending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Flag className="h-5 w-5" aria-hidden="true" />}
          Start ride
        </Button>
        {!online && (
          <p className="text-center text-sm text-muted-foreground">Starting a ride needs signal. What's ahead below still works from saved trips.</p>
        )}
      </div>

      {/* Someone else's ride */}
      <div className="border-t border-border pt-3">
        {!codeOpen ? (
          <button type="button" onClick={() => setCodeOpen(true)} className="inline-flex h-11 items-center text-sm text-muted-foreground">
            Have a code?&nbsp;<span className="font-semibold text-primary">Join a ride</span>
          </button>
        ) : (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!JOIN_CODE_RE.test(clean)) return;
              join.mutate(clean, {
                onError: (err) => toast.error(liveRideErrorMessage(err)),
                onSuccess: () => {
                  buzz("light");
                  toast.success("You've joined the ride.");
                  onStarted?.();
                },
              });
            }}
          >
            <label htmlFor="live-code" className="block text-sm font-semibold text-foreground">
              Join with a code
            </label>
            <div className="flex gap-2">
              <Input
                id="live-code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. K7MPQ2"
                autoCapitalize="characters"
                autoComplete="off"
                autoFocus
                maxLength={8}
                className="h-12 flex-1 font-mono text-lg tracking-widest"
              />
              <Button type="submit" className="h-12 px-5 text-base" disabled={!JOIN_CODE_RE.test(clean) || join.isPending || !online}>
                {join.isPending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : "Join"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
};

export default StartRidePanel;
