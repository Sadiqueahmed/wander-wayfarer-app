/**
 * R2.4: Fuel and Dhaba inside Ride Mode (the owner's test ride, 2026-11-24:
 * the buttons used to open Google Maps in a new tab). Lists the pumps or
 * places to eat ahead on the route, nearest first; in a group ride they're
 * pinned on the group map too. The leader can add one to the route, a rider
 * can suggest one to the leader, and anyone can hand off to Google Maps.
 */
import { Loader2, MapPin, Navigation, Plus, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import OsmBadge from "@/components/road/OsmBadge";
import { useAddRideStop, useSuggestRideStop, type LiveRide } from "@/hooks/useLiveRide";
import { googleMapsNearbyLink } from "@/lib/maps/googleLink";
import { mapsLink } from "@/lib/sos";
import { liveRideErrorMessage } from "@/lib/liveRide";
import { placeKey, placeKmText, StopError, type FinderKind, type RidePlace } from "@/lib/rideStops";
import { aheadWord, type AheadMode } from "@/lib/ride";
import { cn } from "@/lib/utils";

interface Props {
  kind: FinderKind;
  places: RidePlace[];
  /** Still fetching from OpenStreetMap. */
  loading: boolean;
  /** OpenStreetMap didn't answer, or there's no signal. */
  failed: boolean;
  mode: AheadMode | null;
  fix: { lat: number; lng: number } | null;
  /** The group ride this rider is in, if any. */
  ride: LiveRide | null;
  isLeader: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
}

const TITLE: Record<FinderKind, string> = { fuel: "Fuel ahead", food: "Dhabas and food ahead" };
const GOOGLE_QUERY: Record<FinderKind, string> = { fuel: "petrol pump", food: "dhaba" };

const errorText = (e: unknown) => (e instanceof StopError ? e.message : liveRideErrorMessage(e));

const PlaceFinder = ({ kind, places, loading, failed, mode, fix, ride, isLeader, selectedId, onSelect, onClose }: Props) => {
  const add = useAddRideStop(ride);
  const suggest = useSuggestRideStop(ride?.id ?? null);
  const stopKeys = new Set((ride?.stops ?? []).map(placeKey));
  const busyId = add.isPending ? (add.variables && placeKey(add.variables)) : suggest.isPending ? suggest.variables && placeKey(suggest.variables) : null;

  const onAdd = (p: RidePlace) =>
    add.mutate(
      { name: p.name, lat: p.lat, lng: p.lng },
      {
        onSuccess: () => toast.success(`${p.name} is on the route. The group has been told.`),
        onError: (e) => toast.error(errorText(e)),
      },
    );
  const onSuggest = (p: RidePlace) =>
    suggest.mutate(
      { lat: p.lat, lng: p.lng },
      {
        onSuccess: (r) => toast.success(r?.duplicate ? "Already suggested to your lead." : "Sent to your lead."),
        onError: (e) => toast.error(errorText(e)),
      },
    );

  return (
    <section aria-label={TITLE[kind]} className="rounded-3xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{TITLE[kind]}</h2>
        <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close">
          <X className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>
      {ride && places.length > 0 && (
        <p className="mt-1 text-sm text-muted-foreground">
          {isLeader ? "Pinned on the group map. Add one and the route goes through it." : "Pinned on the group map. Suggest one and your lead can add it."}
        </p>
      )}

      {loading && places.length === 0 ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
      ) : places.length === 0 ? (
        <p className="mt-3 text-base text-foreground">
          {failed
            ? "OpenStreetMap isn't answering, or there's no signal. Try Google Maps below."
            : `Nothing on OpenStreetMap ${mode === "nearby" || !mode ? "near you" : "ahead"}. Google Maps may know more.`}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {places.map((p) => {
            const key = placeKey(p);
            const onRoute = stopKeys.has(key);
            const busy = busyId === key;
            const nav = mapsLink(p.lat, p.lng);
            return (
              <li
                key={p.id}
                className={cn("rounded-2xl border p-3", selectedId === p.id ? "border-primary bg-primary/5" : "border-border bg-background")}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{p.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {[p.detail, onRoute ? "On the route" : null].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {p.km !== null && (
                    <p className="shrink-0 text-right">
                      <span className="block font-display text-xl font-semibold tabular-nums text-foreground">{placeKmText(p.km)}</span>
                      {p.km >= 0.5 && mode && <span className="text-xs text-muted-foreground">{aheadWord(mode)}</span>}
                    </p>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ride && (
                    <Button type="button" size="sm" variant="outline" onClick={() => onSelect(selectedId === p.id ? null : p.id)}>
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      Show on map
                    </Button>
                  )}
                  {ride && isLeader && !onRoute && (
                    <Button type="button" size="sm" onClick={() => onAdd(p)} disabled={add.isPending}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                      Add to route
                    </Button>
                  )}
                  {ride && !isLeader && !onRoute && (
                    <Button type="button" size="sm" variant="outline" onClick={() => onSuggest(p)} disabled={suggest.isPending}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                      Suggest to lead
                    </Button>
                  )}
                  {nav && (
                    <Button asChild size="sm" variant="ghost">
                      <a href={nav} target="_blank" rel="noreferrer">
                        <Navigation className="h-4 w-4" aria-hidden="true" />
                        Navigate
                      </a>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <OsmBadge />
        <a
          href={googleMapsNearbyLink(GOOGLE_QUERY[kind], fix)}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-primary underline underline-offset-2"
        >
          More in Google Maps
        </a>
      </div>
    </section>
  );
};

export default PlaceFinder;
