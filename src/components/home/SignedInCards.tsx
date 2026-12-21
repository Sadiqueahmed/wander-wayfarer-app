import { Link } from "react-router-dom";
import { formatDistanceToNowStrict } from "date-fns";
import { AlertTriangle, CalendarDays, Route, ShieldCheck, Users } from "lucide-react";
import { EmptyState, TripCard, type TripStatus } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import { useClubActivity, useRoadAlerts, type ActiveTrip } from "@/hooks/useHome";
import { formatDateRange } from "@/lib/format";
import { cn } from "@/lib/utils";
import { tripStage } from "@/lib/trips/tripStage";
import PostPreviewList from "./PostPreviewList";
import { useUpcomingFestivals } from "@/hooks/useNortheastEvents";
import { FestivalRow } from "./Festivals";

/** Heading row for a signed-in home panel. */
const PanelHeading = ({ id, title, link }: { id: string; title: string; link?: { to: string; label: string } }) => (
  <div className="mb-2 flex items-center justify-between gap-3 sm:mb-3 sm:items-baseline">
    <h2 id={id} className="font-display text-xl text-foreground">
      {title}
    </h2>
    {link && (
      <Link to={link.to} className="-mr-2 inline-flex h-10 shrink-0 items-center px-2 text-sm font-medium text-primary underline-offset-4 hover:underline desk:mr-0 desk:h-auto desk:px-0">
        {link.label}
      </Link>
    )}
  </div>
);

/** The card's chip from the shared stage rule (T0.2). */
const tripStatus = (trip: ActiveTrip): TripStatus => {
  const stage = tripStage(trip);
  return stage === "riding" ? "active" : stage === "planned" ? "planned" : "draft";
};

/** The trip in progress, or a nudge to start one. */
export const ActiveTripPanel = ({ trip, isLoading }: { trip: ActiveTrip | null | undefined; isLoading: boolean }) => (
  <section aria-labelledby="home-trip-title">
    <PanelHeading id="home-trip-title" title={trip && tripStage(trip) === "riding" ? "On the road" : "Your next trip"} link={{ to: "/me?tab=trips", label: "My trips" }} />
    {isLoading ? (
      <Skeleton className="h-40 rounded-2xl" />
    ) : trip ? (
      <TripCard
        title={trip.title}
        from={trip.start_location}
        to={trip.end_location}
        startDate={trip.start_date}
        endDate={trip.end_date}
        distanceKm={trip.total_distance}
        status={tripStatus(trip)}
        href={`/plan?trip=${trip.id}`}
      />
    ) : (
      <EmptyState
        icon={Route}
        compact
        title="No trip planned yet"
        description="Pick a start and an end. We'll work out the route, permits and fuel stops."
        action={{ label: "Plan a trip", to: "/plan" }}
      />
    )}
  </section>
);

const SEVERITY: Record<string, { label: string; className: string }> = {
  critical: { label: "Critical", className: "bg-danger text-danger-foreground" },
  high: { label: "High", className: "bg-danger/10 text-danger" },
  moderate: { label: "Moderate", className: "bg-primary/10 text-primary" },
  low: { label: "Low", className: "bg-muted text-muted-foreground" },
};

/** Active road reports, with ones on the user's route first. */
export const RoadAlertsPanel = ({ trip }: { trip: ActiveTrip | null | undefined }) => {
  const { data: alerts, isLoading, isError } = useRoadAlerts(trip ?? null);
  const anyOnRoute = alerts?.some((a) => a.onRoute);

  return (
    <section aria-labelledby="home-road-title">
      <PanelHeading id="home-road-title" title="Road alerts" link={{ to: "/road", label: "Road tools" }} />
      {isLoading ? (
        <Skeleton className="h-32 rounded-2xl" />
      ) : isError || !alerts || alerts.length === 0 ? (
        <EmptyState
          compact
          icon={ShieldCheck}
          title={isError ? "Road alerts didn't load" : "No active road alerts"}
          description={
            isError
              ? "Check your connection. Emergency numbers are on the Road page and work offline."
              : "Nobody has reported a blockage or landslide. Seen one? Report it for the next rider."
          }
          action={{ label: "Report a road problem", to: "/road" }}
        />
      ) : (
        <>
          {trip && (
            <p className="mb-2 text-xs text-muted-foreground">
              {anyOnRoute
                ? `Alerts that mention ${trip.start_location} or ${trip.end_location} are shown first.`
                : `Nothing reported near ${trip.end_location}. Latest alerts across the Northeast:`}
            </p>
          )}
          <ul className="space-y-2">
            {alerts.map((a) => {
              const sev = SEVERITY[a.severity] ?? SEVERITY.moderate;
              return (
                <li key={a.id} className="flex gap-3 rounded-xl border border-border bg-card p-3">
                  <AlertTriangle className={cn("mt-0.5 h-4 w-4 shrink-0", a.severity === "low" ? "text-muted-foreground" : "text-danger")} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-foreground">{a.route_name}</p>
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", sev.className)}>{sev.label}</span>
                      {a.onRoute && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">On your route</span>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {a.location} · {formatDistanceToNowStrict(new Date(a.created_at), { addSuffix: true })}
                    </p>
                    {a.description && <p className="mt-1 line-clamp-2 text-sm text-foreground">{a.description}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
};

/** The next festival worth planning around. */
export const NextFestivalPanel = () => {
  const [next] = useUpcomingFestivals(1);
  if (!next) return null;
  return (
    <section aria-labelledby="home-festival-title">
      <PanelHeading id="home-festival-title" title="Next festival" link={{ to: "/festivals", label: "Festival calendar" }} />
      <FestivalRow festival={next} />
    </section>
  );
};

/** What's happening in the user's clubs, or an invitation to join one. */
export const ClubActivityPanel = ({ userId }: { userId: string }) => {
  const { data, isLoading } = useClubActivity(userId);

  return (
    <section aria-labelledby="home-clubs-title">
      <PanelHeading id="home-clubs-title" title="Your clubs" link={{ to: "/community", label: "Community" }} />
      {isLoading ? (
        <Skeleton className="h-32 rounded-2xl" />
      ) : !data || data.clubCount === 0 ? (
        <EmptyState
          compact
          icon={Users}
          title="You haven't joined a club yet"
          description="Riding clubs and travel groups post rides, meet-ups and road news here."
          action={{ label: "Find a club", to: "/community" }}
        />
      ) : data.posts.length === 0 && data.events.length === 0 ? (
        <EmptyState
          compact
          icon={Users}
          title="Quiet in your clubs"
          description={`Nothing new in your ${data.clubCount === 1 ? "club" : `${data.clubCount} clubs`} yet. Start the conversation.`}
          action={{ label: "Share a tip", to: "/community" }}
        />
      ) : (
        <div className="space-y-3">
          {data.events.length > 0 && (
            <ul className="space-y-2">
              {data.events.map((ev) => (
                <li key={ev.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                  <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{ev.title}</p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {[formatDateRange(ev.event_date, null), ev.location].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {data.posts.length > 0 && <PostPreviewList posts={data.posts} />}
        </div>
      )}
    </section>
  );
};

