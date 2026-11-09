/**
 * Help points (P7.3) on /road and the profile's glovebox: mechanics, puncture
 * shops, towing, fuel, ATMs and hospitals added by riders. Replaces the old
 * placeholder mechanics list.
 *
 * Trust, as for community places: a point shows at once as "Community-added,
 * unverified" until 3 other riders confirm it. Phone numbers show only after
 * an admin approves them (the rider who added one sees it as "waiting").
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
import { useQuietLocation, type Here } from "@/hooks/useQuietLocation";
import {
  HELP_CONFIRMATIONS_TO_VERIFY,
  HELP_KINDS,
  helpKind,
  servesLabel,
  sortHelpPoints,
  telHref,
  type HelpKind,
  type HelpPoint,
} from "@/lib/helpPoints";
import { distanceLabel, mapsLink } from "@/lib/sos";
import { cn } from "@/lib/utils";
import { KIND_ICONS } from "./helpKindIcons";


const FIRST_PAGE = 10;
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

const HelpPoints = () => {
  const { user } = useAuth();
  const points = useHelpPoints();
  const phones = useHelpPhones(user?.id);
  const confirmations = useMyHelpConfirmations(user?.id);
  const toggle = useToggleHelpConfirmation(user?.id);
  const [here, locate, locateFailed] = useQuietLocation();
  const [kind, setKind] = useState<HelpKind | typeof ALL>(ALL);
  const [showAll, setShowAll] = useState(false);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of points.data ?? []) c[p.kind] = (c[p.kind] ?? 0) + 1;
    return c;
  }, [points.data]);

  const list = useMemo(() => {
    const filtered = (points.data ?? []).filter((p) => kind === ALL || p.kind === kind);
    return sortHelpPoints(filtered, here);
  }, [points.data, kind, here]);
  const shown = showAll ? list : list.slice(0, FIRST_PAGE);
  // Signed-out riders are sent to sign in and back by ProtectedRoute.
  const addHref = "/road/help/add";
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
          Hurt, or stuck somewhere unsafe? Call 112 first. It works on any network.
        </p>
        <Button asChild size="sm" className="h-10 shrink-0 bg-danger text-danger-foreground hover:bg-danger/90">
          <a href="tel:112">
            <Phone className="h-4 w-4" aria-hidden="true" />
            Call 112
          </a>
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Kind of help" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
            {[{ value: ALL, label: "All" } as const, ...HELP_KINDS].map((k) => {
              const active = kind === k.value;
              const n = k.value === ALL ? (points.data?.length ?? 0) : (counts[k.value] ?? 0);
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
        <Button asChild size="sm" variant="secondary" className="h-10 shrink-0">
          <Link to={addHref}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add a help point
          </Link>
        </Button>
      </div>

      {!here && (points.data?.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={locate} className="h-9 px-2 text-muted-foreground">
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
            Sort by distance from me
          </Button>
          {locateFailed && <span className="text-xs text-muted-foreground">Couldn't find your location, so the list isn't sorted by distance.</span>}
        </div>
      )}

      {points.isLoading ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : points.isError ? (
        <p className="text-sm text-muted-foreground">Couldn't load help points. Check your connection and refresh.</p>
      ) : list.length === 0 ? (
        <EmptyState
          icon={kindInfo ? KIND_ICONS[kindInfo.value as HelpKind] : Wrench}
          title={kindInfo ? `No ${kindInfo.plural} listed yet` : "No help points listed yet"}
          description="Riders add the mechanics, puncture shops, fuel stations, ATMs and hospitals they've used. Know a good one? Add it so the next rider finds it."
          action={{ label: "Add a help point", to: addHref }}
        />
      ) : (
        <>
          <ul className="grid gap-3 md:grid-cols-2">
            {shown.map((p) => (
              <HelpPointCard
                key={p.id}
                point={p}
                here={here}
                phone={phones.data?.[p.id]}
                me={user?.id}
                confirmed={confirmations.data?.has(p.id) ?? false}
                onConfirm={() => confirm(p)}
                confirming={toggle.isPending}
              />
            ))}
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
      </p>
    </div>
  );
};

export default HelpPoints;
