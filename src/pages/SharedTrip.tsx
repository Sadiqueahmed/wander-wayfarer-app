/**
 * /t/:slug (P4.5): a trip a rider chose to share. Route map, stops and the
 * day-by-day plan, read-only, with "Copy this trip" into the planner. Dates,
 * budget and travellers are never part of it (get_shared_trip leaves them out).
 * Link previews (WhatsApp etc.) come from netlify/edge-functions/trip-share.ts.
 */
import { publicOrigin } from "@/lib/native/platform";
import { lazy } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Bed,
  Camera,
  Clock,
  Coffee,
  Copy,
  Fuel,
  Link2Off,
  MapPin,
  Navigation,
  NotebookPen,
  PencilLine,
  Route as RouteIcon,
  Share2,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, MapPanel, PageHeader, Section, StatPill } from "@/components/design";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useSharedTrip } from "@/hooks/useSharedTrip";
import {
  copySharedLink,
  isLoop,
  publicImageUrl,
  routeLine,
  shareMeta,
  sharePath,
  stopNames,
  type SharedDay,
  type SharedTrip as Shared,
} from "@/lib/share/tripShare";

const RouteMap = lazy(() => import("@/components/share/RouteMap"));

const ITEM_ICONS: Record<string, LucideIcon> = {
  leg: Navigation,
  poi: MapPin,
  note: NotebookPen,
  lodging: Bed,
  photo: Camera,
  fuel: Fuel,
  food: Coffee,
};

const hours = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
};

const initials = (name: string | null | undefined) =>
  (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "R";

const TripSkeleton = () => (
  <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12" aria-busy="true" aria-label="Loading trip">
    <Skeleton className="mb-3 h-4 w-40" />
    <Skeleton className="mb-4 h-12 w-2/3" />
    <Skeleton className="mb-8 h-4 w-1/3" />
    <Skeleton className="h-72 w-full rounded-2xl" />
  </div>
);

const SharedTrip = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: trip, isLoading, isError } = useSharedTrip(slug);

  let content: React.ReactNode;
  if (isLoading) {
    content = <TripSkeleton />;
  } else if (!trip) {
    content = (
      <div className="mx-auto max-w-xl px-4 py-16">
        <SEO title="Trip not shared — Ridgeloom" description="This trip isn't shared." />
        <h1 className="sr-only">{isError ? "Couldn't load this trip" : "This trip isn't shared"}</h1>
        <EmptyState
          icon={Link2Off}
          title={isError ? "We couldn't load this trip" : "This trip isn't shared"}
          description={
            isError
              ? "Check your connection and try again."
              : "The link may be wrong, or the rider turned sharing off. Our trip templates are a good place to start your own."
          }
          action={{ label: "Browse trip templates", to: "/#trip-templates" }}
        />
      </div>
    );
  } else {
    content = <TripView trip={trip} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">{content}</div>
      <Footer />
    </div>
  );
};

function TripView({ trip }: { trip: Shared }) {
  const { user } = useAuth();
  const mine = user?.id === trip.author?.id;
  const origin = publicOrigin();
  const image = trip.share_image ? publicImageUrl(import.meta.env.VITE_SUPABASE_URL, trip.share_image) : null;
  const meta = shareMeta(trip, origin, image);
  const names = stopNames(trip.stops);
  const loop = isLoop(trip.stops);

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: trip.title, text: meta.description, url: meta.url });
      } else {
        await navigator.clipboard.writeText(meta.url);
        toast.success("Link copied.");
      }
    } catch {
      // The share sheet was closed.
    }
  };

  return (
    <>
      <SEO title={meta.title} description={meta.description} canonical={meta.url} image={image ?? undefined} type="article" />

      <PageHeader
        entity
        eyebrow={loop ? "Shared road trip · loop" : "Shared road trip"}
        title={trip.title}
        description={trip.description ?? routeLine(trip.stops, 6)}
        actions={
          <div className="flex flex-wrap gap-2">
            {mine ? (
              <Button asChild>
                <Link to={`/plan?trip=${trip.id}`}>
                  <PencilLine className="mr-2 h-4 w-4" aria-hidden="true" />
                  Edit in planner
                </Link>
              </Button>
            ) : (
              <Button asChild>
                <Link to={copySharedLink(trip.slug)}>
                  <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
                  Copy this trip
                </Link>
              </Button>
            )}
            <Button variant="outline" size="icon" onClick={() => void share()} aria-label={`Share ${trip.title}`}>
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          {trip.days.length > 0 && <StatPill icon={Clock} tone="amber" value={`${trip.days.length} ${trip.days.length === 1 ? "day" : "days"}`} label="On the road" />}
          {trip.distance_km && (
            <StatPill icon={RouteIcon} tone="river" value={`${Math.round(trip.distance_km).toLocaleString("en-IN")} km`} label={trip.duration_min ? `${hours(trip.duration_min)} riding` : "By road"} />
          )}
          <StatPill icon={MapPin} tone="forest" value={`${names.length} ${names.length === 1 ? "stop" : "stops"}`} label={loop ? "Back where it starts" : `${names[0] ?? ""} to ${names[names.length - 1] ?? ""}`} />
        </div>
        {trip.author && (
          <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Avatar className="h-7 w-7">
              {trip.author.avatar_url && <AvatarImage src={trip.author.avatar_url} alt="" />}
              <AvatarFallback className="text-xs">{initials(trip.author.name)}</AvatarFallback>
            </Avatar>
            <span>
              Shared by{" "}
              <Link to={`/user/${trip.author.id}`} className="font-medium text-foreground hover:underline">
                {mine ? "you" : trip.author.name || "a Ridgeloom rider"}
              </Link>
            </span>
          </p>
        )}
      </PageHeader>

      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 pb-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <MapPanel title="The route" heightClassName="h-[320px] sm:h-[460px]">
          <RouteMap title={trip.title} stops={trip.stops} route={trip.route} />
        </MapPanel>

        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">Stops</h2>
          <ol className="space-y-3">
            {(loop ? trip.stops.slice(0, -1) : trip.stops).map((s, i, all) => (
              <li key={`${s.name}-${i}`} className="flex items-start gap-3 text-sm">
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-paper ${
                    i === 0 ? "bg-forest" : i === all.length - 1 && !loop ? "bg-clay" : "bg-primary"
                  }`}
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span className="min-w-0 break-words text-foreground">{s.name}</span>
              </li>
            ))}
            {loop && <li className="pl-9 text-xs text-muted-foreground">Then back to {trip.stops[0].name.split(",")[0]}.</li>}
          </ol>
        </div>
      </div>

      {trip.days.length > 0 && (
        <Section tone="muted" title="Day by day" description="The rider's plan. Copy it and change anything to fit your dates and pace.">
          <ol className="grid gap-4 md:grid-cols-2">
            {trip.days.map((d, i) => (
              <DayCard key={d.id ?? i} day={d} n={i + 1} />
            ))}
          </ol>
        </Section>
      )}

      <Section width="narrow" className="text-center">
        <h2 className="font-display text-2xl text-foreground sm:text-3xl">Ride it yourself</h2>
        <p className="mx-auto mt-2 max-w-lg text-muted-foreground">
          Copy this trip into the planner to set your own dates and see fuel, permits, weather and stays along the way.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link to={mine ? `/plan?trip=${trip.id}` : copySharedLink(trip.slug)}>{mine ? "Edit in planner" : "Copy this trip"}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/permits">Check permits</Link>
          </Button>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Link: <Link to={sharePath(trip.slug)} className="hover:underline">{meta.url.replace(/^https?:\/\//, "")}</Link>
        </p>
      </Section>
    </>
  );
}

function DayCard({ day, n }: { day: SharedDay; n: number }) {
  const { distanceKm, durationMin } = day.summary;
  return (
    <li className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="font-display text-xl text-foreground">Day {n}</h3>
        {distanceKm > 0 && (
          <span className="text-xs tabular-nums text-muted-foreground">
            {Math.round(distanceKm)} km{durationMin > 0 ? ` · ${hours(durationMin)}` : ""}
          </span>
        )}
      </div>
      <ul className="space-y-2.5">
        {day.items.map((it, j) => {
          const Icon = ITEM_ICONS[it.type] ?? Clock;
          return (
            <li key={it.id ?? j} className="flex items-start gap-2.5 text-sm">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0">
                <span className={it.type === "note" ? "text-muted-foreground" : "text-foreground"}>{it.title}</span>
                {(it.details || it.time) && (
                  <span className="block text-xs text-muted-foreground">{[it.details, it.time].filter(Boolean).join(" · ")}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

export default SharedTrip;
