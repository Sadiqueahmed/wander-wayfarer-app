/**
 * A saved trip's own screen in the app (P11.8 B5b, 11-trip mockup): the
 * destination photo with the title, then Days / Checklist / Riders, and
 * Edit route / Start ride in a bottom bar. Reads only what the rider saved.
 * The website has no such page: /trips/:id opens the planner there.
 */
import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BedDouble, Bike, CalendarDays, Car, Check, ChevronRight, Download, FileCheck2, Loader2, Route, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Trip } from "@/types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/design";
import PhotoCredit from "@/components/PhotoCredit";
import type { PhotoCreditInfo } from "@/data/placePhotos";
import TripInviteComposer from "@/components/community/TripInviteComposer";
import { useTripPhoto } from "@/hooks/useHome";
import { permitsByState, usePermitTracker } from "@/hooks/usePermitTracker";
import { useMyProfile } from "@/hooks/useMyProfile";
import { tripKeys } from "@/hooks/useTrips";
import { PERMIT_DATA, permitsLink } from "@/data/permits";
import TripReady from "@/components/app/trip/TripReady";
import { countdownLine, tripPermitStates } from "@/lib/trips/tripJobs";
import { formatDateRange } from "@/lib/format";
import { tripTitle } from "@/lib/homeTrip";
import { tripTitle as plannerTitle } from "@/lib/planner/tripTitle";
import { useSavedTrips } from "@/hooks/useRideData";
import { dayCards, tripMeta } from "@/lib/planner/tripScreen";
import { tripDetailsFor } from "@/lib/permitFit";
import { useAppChrome } from "@/lib/native/appChrome";
import { cn } from "@/lib/utils";

const DEFAULT_PHOTO: { src: string; credit?: PhotoCreditInfo } = { src: "/images/biker_himalayas.webp" };

type Tab = "days" | "checklist" | "riders";
const TABS: { id: Tab; label: string }[] = [
  { id: "days", label: "Days" },
  { id: "checklist", label: "Checklist" },
  { id: "riders", label: "Riders" },
];

const STATUS_TEXT = { not_applied: "Not applied yet", applied: "Applied, waiting", received: "Got it", expired: "Expired" } as const;

function useTripById(id: string | undefined) {
  return useQuery({
    queryKey: tripKeys.detail(id ?? ""),
    enabled: !!id,
    queryFn: async (): Promise<Trip | null> => {
      const { data, error } = await supabase.from("trips").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      return (data as unknown as Trip) ?? null;
    },
  });
}

const AppTrip = ({ id }: { id: string }) => {
  const navigate = useNavigate();
  const { data: trip, isLoading, isError } = useTripById(id);
  const { data: photo } = useTripPhoto(trip?.end_location);
  const [tab, setTab] = useState<Tab>("days");
  const [exporting, setExporting] = useState(false);
  const packs = useSavedTrips();

  const title = trip ? tripTitle(trip) : "Trip";
  // Ride picks from trips saved for offline: the pack saved for this trip (T0.3),
  // else (packs saved before T0.3) the newest one saved under this trip's title.
  const pack = trip
    ? (packs.data?.find((p) => p.tripId === trip.id) ??
      packs.data?.find((p) => !p.tripId && p.title === plannerTitle(trip.title ?? "", trip.trip_data?.waypoints ?? [])))
    : undefined;
  const startRide = () => navigate(pack ? `/road/ride?trip=${encodeURIComponent(pack.id)}` : "/road/ride");

  const exportPdf = useCallback(async () => {
    if (!trip) return;
    setExporting(true);
    try {
      const [{ buildExportModel }, { downloadTripPdf }, { estimateTolls, loadTollFees }] = await Promise.all([
        import("@/components/planner/export/model"),
        import("@/components/planner/export/buildPdf"),
        import("@/lib/route-intel/tolls"),
      ]);
      const d = trip.trip_data;
      // RR3b: tolls on the saved route (trips saved before RR3b have none).
      const tollPoints = d?.routeData?.distance ? d.routeData.tolls : undefined;
      const tolls = tollPoints
        ? estimateTolls(tollPoints, trip.vehicle_type ?? "", await loadTollFees().catch(() => ({ source: "", feesYear: 0, plazas: [] })))
        : null;
      const model = buildExportModel(
        {
          tripData: {
            title: trip.title ?? "",
            description: trip.description ?? "",
            startDate: trip.start_date ?? "",
            endDate: trip.end_date ?? "",
            travelers: trip.travelers ?? 0,
            budget: trip.budget ?? 0,
            vehicleType: trip.vehicle_type ?? "",
            fuelType: trip.fuel_type ?? "petrol",
            mileage: trip.mileage ?? 0,
            fuelPrice: trip.fuel_price ?? 0,
          },
          waypoints: d?.waypoints ?? [],
          routeData: d?.routeData ?? {},
          dayPlans: d?.dayPlans ?? [],
          aiItinerary: null,
          fuelCost: trip.estimated_fuel_cost ?? 0,
          tolls,
        },
        { title, desc: trip.description ?? "" },
      );
      await downloadTripPdf(model);
      toast.success("Trip saved as PDF.");
    } catch (err) {
      console.error(err);
      toast.error("Couldn't make the PDF. Try again.");
    } finally {
      setExporting(false);
    }
  }, [trip, title]);

  const exportButton = useCallback(
    (iconClassName: string) =>
      trip ? (
        <button type="button" className={iconClassName} aria-label="Export trip as PDF" onClick={exportPdf} disabled={exporting}>
          {exporting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Download className="h-5 w-5" aria-hidden="true" />}
        </button>
      ) : null,
    [trip, exportPdf, exporting],
  );

  const chrome = useMemo(
    () => ({ photoHeader: { solidAfter: 180 }, hideTabs: true, title, barAction: exportButton }),
    [title, exportButton],
  );
  useAppChrome(chrome);

  if (isLoading) {
    return (
      <div aria-busy="true" aria-label="Loading trip">
        <Skeleton className="h-[260px] w-full rounded-none" />
        <div className="space-y-3 px-5 pt-5">
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-[20px]" />
          <Skeleton className="h-28 w-full rounded-[20px]" />
        </div>
      </div>
    );
  }

  if (isError || !trip) {
    return (
      <div className="px-5 pt-24">
        <EmptyState
          icon={Route}
          title={isError ? "Couldn't load this trip" : "Trip not found"}
          description={isError ? "Check your connection and try again." : "It may have been deleted."}
          action={{ label: "My trips", to: "/me/trips" }}
        />
      </div>
    );
  }

  const image = photo ?? DEFAULT_PHOTO;
  const countdown = countdownLine(trip);
  const countNum = countdown ? /^(\d+)( .*)$/.exec(countdown) : null;
  // Past and done trips keep the old summary line; ahead, the countdown leads and the facts sit in a row.
  const meta = countdown ? null : tripMeta(trip);
  const dates = formatDateRange(trip.start_date, trip.end_date)?.replace(/ \d{4}/g, "");
  const vehicle = trip.vehicle_type?.trim();
  const byCar = !!vehicle && !/bike|motor|scooter|two/i.test(vehicle);

  return (
    <div className="pb-[calc(6rem+env(safe-area-inset-bottom,0px))]" data-testid="app-trip">
      <section aria-label="Trip" className="relative h-[260px] overflow-hidden" data-testid="trip-cover">
        <img src={image.src} alt="" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgba(14,13,12,0.55) 0%, rgba(14,13,12,0.2) 40%, hsl(var(--background)) 100%)" }}
        />
        <div className="absolute inset-x-5 bottom-3 dark:[text-shadow:0_1px_10px_rgba(0,0,0,0.45)]">
          <h1 className="line-clamp-2 font-display text-[1.75rem] leading-[1.08] tracking-tight text-foreground">{title}</h1>
          {countdown && (
            <p className="mt-1 text-sm text-foreground/85" data-testid="trip-countdown">
              {countNum ? (
                <>
                  <b className="font-display text-xl tabular-nums text-primary">{countNum[1]}</b>
                  {countNum[2]}
                </>
              ) : (
                countdown
              )}
            </p>
          )}
          {meta && <p className="mt-1 text-sm tabular-nums text-foreground/80">{meta}</p>}
          {image.credit && <PhotoCredit photo={image.credit} className="mt-2 text-[0.6875rem] opacity-80" />}
        </div>
      </section>

      <div className="px-5 pt-3">
        {countdown && (
          <div className="mb-5 flex min-h-12 items-center gap-x-3 gap-y-1 rounded-2xl bg-card px-4 py-2 text-[0.875rem] font-semibold" data-testid="trip-facts">
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3.5 gap-y-1">
              {dates && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  {dates}
                </span>
              )}
              {(trip.travelers ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <span className="sr-only">Riders: </span>
                  {trip.travelers}
                </span>
              )}
              {vehicle && (
                <span className="inline-flex items-center gap-1.5">
                  {byCar ? <Car className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> : <Bike className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
                  {byCar ? "Car" : (trip.travelers ?? 0) > 1 ? "Bikes" : "Bike"}
                </span>
              )}
            </span>
            <Link to={`/plan?trip=${trip.id}`} className="-mr-2 inline-flex h-11 shrink-0 items-center px-2 text-primary">
              Edit
            </Link>
          </div>
        )}

        {countdown && (
          <div className="mb-6">
            <TripReady trip={trip} savedOffline={!!pack} onStartRide={startRide} />
          </div>
        )}

        <div role="tablist" aria-label="Trip" className="flex gap-1 rounded-[14px] bg-card p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "h-11 flex-1 rounded-[10px] text-sm transition-colors",
                tab === t.id ? "bg-foreground font-bold text-background" : "font-semibold text-muted-foreground active:bg-muted",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" className="mt-4">
          {tab === "days" && <Days trip={trip} />}
          {tab === "checklist" && <Checklist trip={trip} />}
          {tab === "riders" && <Riders trip={trip} />}
        </div>
      </div>

      <div
        className="fixed inset-x-0 bottom-0 z-40 flex gap-3 border-t border-border bg-background px-5 pb-[max(env(safe-area-inset-bottom,0px),0.75rem)] pt-3"
        data-testid="trip-action-bar"
      >
        <Button asChild variant="outline" className="h-14 rounded-2xl px-5 text-base">
          <Link to={`/plan?trip=${trip.id}`}>Edit route</Link>
        </Button>
        <Button className="h-14 flex-1 rounded-2xl text-base font-bold" onClick={startRide}>
          Start ride
        </Button>
      </div>
    </div>
  );
};

/* ───────────────────────── Days ───────────────────────── */

const Days = ({ trip }: { trip: Trip }) => {
  const cards = dayCards(trip.trip_data?.dayPlans, trip.start_date);
  if (cards.length === 0) {
    return (
      <EmptyState
        icon={Route}
        title="No days planned yet"
        description="Split the route into riding days in the planner, and they show here."
        action={{ label: "Plan the days", to: `/plan?trip=${trip.id}` }}
      />
    );
  }
  return (
    <ol className="space-y-3" data-testid="trip-days">
      {cards.map((c) => (
        <li key={c.id} className="rounded-[20px] border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-[50px] w-[46px] shrink-0 flex-col items-center justify-center rounded-[14px] bg-muted leading-none" aria-hidden="true">
              <small className="text-[0.66rem] font-bold tracking-[0.08em] text-primary">DAY</small>
              <b className="mt-1 font-display text-lg">{c.n}</b>
            </span>
            <span className="min-w-0 flex-1">
              <span className="sr-only">Day {c.n}: </span>
              <b className="block text-base font-semibold [overflow-wrap:anywhere]">{c.title}</b>
              {c.sub && <small className="mt-0.5 block text-[0.8125rem] tabular-nums text-muted-foreground">{c.sub}</small>}
            </span>
          </div>
          {c.sights.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {c.sights.map((s) => (
                <li key={s} className="inline-flex min-h-8 items-center rounded-full border border-border px-3 text-[0.8125rem]">
                  {s}
                </li>
              ))}
            </ul>
          )}
          {c.stay ? (
            <p className="mt-3 flex items-center gap-2.5 text-[0.84rem] font-semibold">
              <Check className="h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
              {c.stay}
            </p>
          ) : (
            c.stayOpen &&
            c.n < cards.length && (
              <p className="mt-3 flex items-center gap-2.5 text-[0.84rem] text-muted-foreground">
                <BedDouble className="h-4 w-4 shrink-0" aria-hidden="true" />
                No stay picked yet
              </p>
            )
          )}
        </li>
      ))}
    </ol>
  );
};

/* ───────────────────────── Checklist ───────────────────────── */

const Checklist = ({ trip }: { trip: Trip }) => {
  const { user } = useMyProfile();
  const { permits, loading, add } = usePermitTracker(user?.id);
  const states = tripPermitStates(trip);
  const byState = permitsByState(permits, trip.id);

  if (states.length === 0) {
    return (
      <EmptyState
        icon={FileCheck2}
        title="No permits on this route"
        description="Indian riders need no permit for these states. Carry your licence, RC, insurance and PUC."
      />
    );
  }

  return (
    <div data-testid="trip-checklist">
      <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.09em] text-muted-foreground">Permits</h2>
      <ul className="divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card">
        {states.map((state) => {
          const rec = byState.get(state);
          const done = rec?.status === "received";
          return (
            <li key={state} className="flex min-h-16 items-center gap-3 px-4 py-3">
              <span
                className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", done ? "bg-safe/15 text-safe" : "bg-primary/15 text-primary")}
                aria-hidden="true"
              >
                {done ? <Check className="h-4 w-4" /> : <FileCheck2 className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-[0.95rem] font-semibold">{state}</b>
                <small className="block text-[0.8125rem] text-muted-foreground">
                  {PERMIT_DATA[state]?.permitType ?? "Permit"} · {rec ? STATUS_TEXT[rec.status] : "Not tracked"}
                </small>
              </span>
              {!rec && !loading && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-11 rounded-full px-4"
                  disabled={add.isPending}
                  onClick={() => add.mutate({ state, tripDate: trip.start_date ?? undefined, tripId: trip.id })}
                >
                  Track
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <Link
        to={permitsLink(states, undefined, "check", tripDetailsFor({
          startDate: trip.start_date,
          endDate: trip.end_date,
          travelers: trip.travelers,
          plannedDays: trip.trip_data?.dayPlans?.length,
          id: trip.id,
        }))}
        className="mt-3 flex min-h-12 items-center justify-between rounded-2xl px-1 text-[0.95rem] font-semibold text-primary"
      >
        How to apply, fees and gates
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Link>
      <Link to="/me/documents" className="flex min-h-12 items-center justify-between rounded-2xl px-1 text-[0.95rem] font-semibold">
        Update a permit's status
        <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </Link>
    </div>
  );
};

/* ───────────────────────── Riders ───────────────────────── */

interface Asker {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
}

/** Riders who asked to join through this trip's invites (only the invite's poster can read them). */
function useTripAskers(tripId: string) {
  return useQuery({
    queryKey: ["trip-askers", tripId],
    queryFn: async (): Promise<{ invites: number; askers: Asker[] }> => {
      const { data: invites, error } = await supabase.from("trip_invites").select("id").eq("trip_id", tripId);
      if (error) throw error;
      const ids = (invites ?? []).map((i) => i.id);
      if (ids.length === 0) return { invites: 0, askers: [] };
      const { data: reqs, error: rErr } = await supabase.from("trip_join_requests").select("requester_id").in("trip_invite_id", ids);
      if (rErr) throw rErr;
      const people = [...new Set((reqs ?? []).map((r) => r.requester_id))];
      if (people.length === 0) return { invites: ids.length, askers: [] };
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", people);
      return { invites: ids.length, askers: (profiles ?? []) as Asker[] };
    },
    staleTime: 60_000,
  });
}

const Face = ({ name, avatar }: { name: string; avatar: string | null }) =>
  avatar ? (
    <img src={avatar} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-muted font-semibold" aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || "R"}
    </span>
  );

const Riders = ({ trip }: { trip: Trip }) => {
  const { user, profile } = useMyProfile();
  const { data, isLoading } = useTripAskers(trip.id);
  const [inviting, setInviting] = useState(false);
  const me = profile?.full_name?.trim() || "You";
  const others = trip.travelers && trip.travelers > 1 ? trip.travelers - 1 : 0;

  return (
    <div data-testid="trip-riders">
      <ul className="divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card">
        <li className="flex min-h-16 items-center gap-3 px-4 py-3">
          <Face name={me} avatar={profile?.avatar_url ?? null} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[0.95rem] font-semibold">{me}</b>
            <small className="block text-[0.8125rem] text-muted-foreground">Your trip</small>
          </span>
          <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">Lead</span>
        </li>
        {(data?.askers ?? [])
          .filter((a) => a.user_id !== user?.id)
          .map((a) => (
            <li key={a.user_id}>
              <Link to={`/user/${a.user_id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 active:bg-muted">
                <Face name={a.full_name ?? "Rider"} avatar={a.avatar_url} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[0.95rem] font-semibold">{a.full_name ?? "Rider"}</b>
                  <small className="block text-[0.8125rem] text-muted-foreground">Asked to join</small>
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
      </ul>
      {others > 0 && (
        <p className="mt-2 px-1 text-[0.8125rem] text-muted-foreground">
          Planned for {trip.travelers} riders. Start the ride to share a join code with them.
        </p>
      )}
      {!isLoading && data && data.invites > 0 && data.askers.length === 0 && (
        <p className="mt-2 px-1 text-[0.8125rem] text-muted-foreground">Your invite is up in Community. No one has asked to join yet.</p>
      )}
      <Button variant="outline" className="mt-4 h-12 w-full gap-2 rounded-2xl text-[0.95rem]" onClick={() => setInviting(true)}>
        <UserPlus className="h-4 w-4" aria-hidden="true" />
        Find riders for this trip
      </Button>

      <Dialog open={inviting} onOpenChange={setInviting}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Trip invite</DialogTitle>
          </DialogHeader>
          {inviting && (
            <TripInviteComposer
              onClose={() => setInviting(false)}
              initial={{
                tripId: trip.id,
                routeSummary: [trip.start_location, trip.end_location].filter(Boolean).map((p) => p!.split(",")[0].trim()).join(" → "),
                location: trip.start_location?.split(",")[0].trim() ?? "",
                startDate: trip.start_date ?? "",
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AppTrip;
