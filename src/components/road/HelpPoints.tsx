/**
 * Help points (P7.3) on /road and the profile's glovebox: mechanics, puncture
 * shops, towing, fuel, ATMs and hospitals added by riders. Replaces the old
 * placeholder mechanics list.
 *
 * Trust, as for community places: a point shows at once as "Community-added,
 * unverified" until 3 other riders confirm it. Phone numbers show only after
 * an admin approves them (the rider who added one sees it as "waiting").
 *
 * Once we know where the rider is, OpenStreetMap hospitals, clinics, mechanics
 * and tyre shops nearby join the list (P7.4b), labelled unverified, with
 * directions only: no phone numbers from OSM.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Clock,
  LocateFixed,
  Navigation,
  Phone,
  Plus,
  ShieldAlert,
  ThumbsUp,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, TrustBadge } from "@/components/design";
import { useAuth } from "@/hooks/useAuth";
import { useHelpPhones, useHelpPoints, useMyHelpConfirmations, useToggleHelpConfirmation, type HelpPhone } from "@/hooks/useHelpPoints";
import { useOsmPlaces } from "@/hooks/useFuelCashSignal";
import { useQuietLocation, type Here } from "@/hooks/useQuietLocation";
import {
  HELP_CONFIRMATIONS_TO_VERIFY,
  HELP_KINDS,
  countHelpKinds,
  helpKind,
  helpList,
  servesLabel,
  telHref,
  type HelpKind,
  type HelpPoint,
  type OsmHelpPlace,
} from "@/lib/helpPoints";
import { OSM_COPYRIGHT_URL } from "@/lib/osm";
import { distanceLabel, mapsLink } from "@/lib/sos";
import { cn } from "@/lib/utils";
import { KIND_ICONS } from "./helpKindIcons";
import OsmBadge from "./OsmBadge";


const FIRST_PAGE = 10;
/** Signed-out riders are sent to sign in and back by ProtectedRoute. */
export const ADD_HELP_POINT = "/road/help/add";
const ALL = "all";

interface CardProps {
  point: HelpPoint;
  here: Here;
  phone?: HelpPhone;
  me?: string;
  confirmed: boolean;
  onConfirm: () => void;
  confirming: boolean;
}

const HelpPointCard = ({ point, here, phone, me, confirmed, onConfirm, confirming }: CardProps) => {
  const kind = helpKind(point.kind);
  const Icon = KIND_ICONS[point.kind as HelpKind] ?? Wrench;
  const verified = point.verification === "verified";
  const mine = Boolean(me) && point.added_by === me;
  const serves = point.kind === "mechanic" ? servesLabel(point.serves) : null;

  return (
    <li className="flex flex-col rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">{point.name}</p>
          <p className="text-sm text-muted-foreground">
            {kind.label}
            {serves && ` · ${serves}`}
            {point.open_24h && " · Open 24 hours"}
          </p>
          <p className="text-sm text-muted-foreground">
            {[point.area, point.state].filter(Boolean).join(", ")}
            {here && <> · {distanceLabel(here, point)} away</>}
          </p>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <TrustBadge status={verified ? "verified" : "community"} />
        {!verified && (
          <span className="text-xs tabular-nums text-muted-foreground">
            {point.confirmations} of {HELP_CONFIRMATIONS_TO_VERIFY} rider confirmations
          </span>
        )}
      </div>

      {point.notes && <p className="mt-2 text-sm text-foreground">{point.notes}</p>}

      {phone && phone.status !== "approved" && (
        <p className="mt-2 text-xs text-muted-foreground">
          {phone.status === "pending"
            ? `Your number (${phone.phone}) shows once our team has checked it.`
            : "We couldn't confirm the number you gave, so it isn't shown."}
        </p>
      )}

      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        {phone?.status === "approved" && (
          <Button asChild size="sm" className="h-10">
            <a href={telHref(phone.phone)}>
              <Phone className="h-4 w-4" aria-hidden="true" />
              Call {phone.phone}
            </a>
          </Button>
        )}
        <Button asChild variant="outline" size="sm" className="h-10">
          <a href={mapsLink(point.lat, point.lng)} target="_blank" rel="noreferrer">
            <Navigation className="h-4 w-4" aria-hidden="true" />
            Directions
          </a>
        </Button>
        {me && !verified && !mine && (
          <Button
            variant={confirmed ? "secondary" : "outline"}
            size="sm"
            className="h-10"
            aria-pressed={confirmed}
            disabled={confirming}
            onClick={onConfirm}
          >
            <ThumbsUp className="h-4 w-4" aria-hidden="true" />
            {confirmed ? "You confirmed it" : "I've been here, it's real"}
          </Button>
        )}
      </div>
    </li>
  );
};

const emergencyText = (e: boolean | null) =>
  e === true ? "Emergency care" : e === false ? "No emergency department" : null;

/** A place from OpenStreetMap: directions only, and a nudge to add it properly. */
const OsmHelpCard = ({ place, here }: { place: OsmHelpPlace; here: Here }) => {
  const Icon = KIND_ICONS[place.kind] ?? Wrench;
  const addHref = `/road/help/add?kind=${place.kind}&lat=${place.lat.toFixed(5)}&lng=${place.lng.toFixed(5)}`;
  return (
    <li className="flex flex-col rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">{place.name}</p>
          <p className="text-sm text-muted-foreground">
            {[place.detail, emergencyText(place.emergency), place.open24h ? "Open 24 hours" : null].filter(Boolean).join(" · ")}
          </p>
          {here && <p className="text-sm text-muted-foreground">{distanceLabel(here, place)} away</p>}
        </div>
      </div>

      <div className="mt-2">
        <OsmBadge />
      </div>

      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        <Button asChild variant="outline" size="sm" className="h-10">
          <a href={mapsLink(place.lat, place.lng)} target="_blank" rel="noreferrer">
            <Navigation className="h-4 w-4" aria-hidden="true" />
            Directions
          </a>
        </Button>
        <Button asChild variant="ghost" size="sm" className="h-10 text-muted-foreground">
          <Link to={addHref}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Been here? Add it
          </Link>
        </Button>
      </div>
    </li>
  );
};

interface HelpPointsListProps {
  /** Where distances are measured from: the rider, or a town they picked. */
  here: Here;
  locate: () => void;
  locateFailed: boolean;
  /** The screen asks for the location itself (the app's thumb bar, R1.59b). */
  hideLocate?: boolean;
  /** The screen puts "Add a help point" in its thumb bar. */
  hideAdd?: boolean;
}

/** Help points around `here`; the screen owns the location. */
export const HelpPointsList = ({ here, locate, locateFailed, hideLocate, hideAdd }: HelpPointsListProps) => {
  const { user } = useAuth();
  const points = useHelpPoints();
  const phones = useHelpPhones(user?.id);
  const confirmations = useMyHelpConfirmations(user?.id);
  const toggle = useToggleHelpConfirmation(user?.id);
  const osm = useOsmPlaces(here);
  const [kind, setKind] = useState<HelpKind | typeof ALL>(ALL);
  const [showAll, setShowAll] = useState(false);

  const all = useMemo(() => helpList(points.data ?? [], osm.data ?? [], here), [points.data, osm.data, here]);
  const counts = useMemo(() => countHelpKinds(all), [all]);
  const list = useMemo(() => (kind === ALL ? all : helpList(points.data ?? [], osm.data ?? [], here, kind)), [all, points.data, osm.data, here, kind]);
  const showsOsm = all.some((i) => i.source === "osm");
  const shown = showAll ? list : list.slice(0, FIRST_PAGE);
  const kindInfo = kind === ALL ? null : helpKind(kind);

  const confirm = (p: HelpPoint) => {
    const confirmed = confirmations.data?.has(p.id) ?? false;
    toggle.mutate(
      { pointId: p.id, confirmed },
      {
        onSuccess: () => toast.success(confirmed ? "Confirmation taken back" : "Thanks for confirming"),
        onError: (err) => toast.error((err as { message?: string }).message ?? "Couldn't save that. Try again."),
      },
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-danger/25 bg-danger/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-sm text-foreground">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          Hurt, or stuck somewhere unsafe? Call 112 first. It works on any network. For an ambulance, call 108.
        </p>
        <div className="flex shrink-0 gap-2">
          <Button asChild size="sm" className="h-10 bg-danger text-danger-foreground hover:bg-danger/90">
            <a href="tel:112">
              <Phone className="h-4 w-4" aria-hidden="true" />
              Call 112
            </a>
          </Button>
          <Button asChild size="sm" variant="outline" className="h-10 border-danger/40 text-danger hover:bg-danger/10">
            <a href="tel:108">
              <Phone className="h-4 w-4" aria-hidden="true" />
              Call 108
            </a>
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* One row that scrolls sideways on phones, with a fade at the right edge (R1.31d). */}
        <div
          role="group"
          aria-label="Kind of help"
          className="no-scrollbar -mx-4 overflow-x-auto px-4 pr-8 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] sm:mx-0 sm:px-0 sm:[mask-image:none]"
        >
          <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
            {[{ value: ALL, label: "All" } as const, ...HELP_KINDS].map((k) => {
              const active = kind === k.value;
              const n = k.value === ALL ? all.length : (counts[k.value] ?? 0);
              return (
                <li key={k.value}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setKind(k.value);
                      setShowAll(false);
                    }}
                    className={cn(
                      "inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm transition-colors",
                      active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/40",
                    )}
                  >
                    {k.label}
                    {points.data && <span className={cn("tabular-nums", active ? "opacity-80" : "text-muted-foreground")}>{n}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        {!hideAdd && (
          <Button asChild size="sm" variant="secondary" className="h-11 shrink-0">
            <Link to={ADD_HELP_POINT}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add a help point
            </Link>
          </Button>
        )}
      </div>

      {!here && !hideLocate && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Button variant="outline" size="sm" onClick={locate} className="h-10">
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
            Find help near me
          </Button>
          <span className="text-xs text-muted-foreground">
            {locateFailed
              ? "Couldn't find your location. Check that location is allowed for this site."
              : "Sorts by distance and adds hospitals, clinics and repair shops from OpenStreetMap."}
          </span>
        </div>
      )}
      {here && osm.isError && (
        <p className="text-xs text-muted-foreground">OpenStreetMap isn't answering right now, so only places riders added are shown.</p>
      )}

      {points.isLoading ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : points.isError ? (
        <p className="text-sm text-muted-foreground">Couldn't load help points. Check your connection and refresh.</p>
      ) : list.length === 0 && here && osm.isLoading ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : list.length === 0 ? (
        // Compact, and no second "Add a help point": that button sits right above (R1.31d).
        <EmptyState
          compact
          icon={kindInfo ? KIND_ICONS[kindInfo.value as HelpKind] : Wrench}
          title={kindInfo ? `No ${kindInfo.plural} listed yet` : "No help points listed yet"}
          description="Riders add the mechanics, puncture shops, fuel stations, ATMs and hospitals they've used. Know a good one? Add it so the next rider finds it."
        />
      ) : (
        <>
          <ul className="grid gap-3 md:grid-cols-2">
            {shown.map((item) =>
              item.source === "osm" ? (
                <OsmHelpCard key={item.key} place={item.place} here={here} />
              ) : (
                <HelpPointCard
                  key={item.key}
                  point={item.point}
                  here={here}
                  phone={phones.data?.[item.point.id]}
                  me={user?.id}
                  confirmed={confirmations.data?.has(item.point.id) ?? false}
                  onConfirm={() => confirm(item.point)}
                  confirming={toggle.isPending}
                />
              ),
            )}
          </ul>
          {list.length > FIRST_PAGE && !showAll && (
            <Button variant="outline" onClick={() => setShowAll(true)} className="h-10">
              Show all {list.length}
            </Button>
          )}
        </>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Added by riders. A help point is verified once {HELP_CONFIRMATIONS_TO_VERIFY} other riders confirm it, and numbers
        show only after our team checks them. Call ahead: hours change.
        {showsOsm && (
          <>
            {" "}Places marked OpenStreetMap come from{" "}
            <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              © OpenStreetMap contributors
            </a>{" "}
            and nobody here has checked them.
          </>
        )}
      </p>
    </div>
  );
};

/** On the website's /road and the profile: finds the rider itself. */
const HelpPoints = () => {
  const [here, locate, locateFailed] = useQuietLocation();
  return <HelpPointsList here={here} locate={locate} locateFailed={locateFailed} />;
};

export default HelpPoints;
