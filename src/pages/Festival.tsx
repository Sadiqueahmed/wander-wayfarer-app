/**
 * /festivals/:slug (P3.4): one festival edition. Honest dates (with how sure
 * we are), where it is, travel notes, "Plan a trip around this", a calendar
 * file, convoys riding there (Ride to the festival), places nearby and what
 * else is coming up.
 */
import { isNative, publicOrigin } from "@/lib/native/platform";
import { useAppChrome } from "@/lib/native/appChrome";
import { lazy, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  CalendarDays,
  CalendarPlus,
  CalendarX,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Share2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, MapPanel, PageHeader, PlaceCard, Section, StatPill } from "@/components/design";
import { FestivalRow } from "@/components/home/Festivals";
import FestivalConvoys from "@/components/community/FestivalConvoys";
import FestivalRideStories from "@/components/community/FestivalRideStories";
import { FestivalCrafts, FestivalGallery } from "@/components/festival/FestivalPhotos";
import NermPage from "@/components/nerm/NermPage";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { creditAt, realImages } from "@/data/placePhotos";
import { useFestivalCalendar } from "@/hooks/useNortheastEvents";
import { REGIONAL_RADIUS_KM, useFestivalPlaces } from "@/hooks/useFestivalPlaces";
import type { NearbyPlace } from "@/hooks/usePlace";
import { activeEvents, eventLifecycle, festivalWhen, formatEventDates } from "@/lib/events/lifecycle";
import {
  dateStatusLabel,
  festivalDays,
  festivalIcs,
  festivalCrafts,
  festivalGallery,
  festivalPath,
  nextEditionOf,
  planAroundHref,
} from "@/lib/events/calendar";
import { placePath, placeTypeLabel } from "@/lib/places";
import { communityForEvent, communityPath } from "@/data/communities";
import { guideForState, stateGuidePath } from "@/data/stateGuides";
import type { NortheastEvent } from "@/types/event";

const PlaceMap = lazy(() => import("@/components/place/PlaceMap"));

const cardImage = (p: NearbyPlace) => {
  const src = realImages(p.images)[0];
  if (!src) return null;
  return { src, alt: p.name, credit: creditAt(p.image_credits, (p.images ?? []).indexOf(src)) };
};

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

const FestivalSkeleton = () => (
  <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12" aria-busy="true" aria-label="Loading festival">
    <Skeleton className="mb-3 h-4 w-40" />
    <Skeleton className="mb-4 h-12 w-2/3" />
    <Skeleton className="mb-8 h-4 w-1/3" />
    <Skeleton className="h-48 w-full rounded-2xl" />
  </div>
);

const Festival = () => {
  const { slug } = useParams<{ slug: string }>();
  const { events, settled } = useFestivalCalendar();
  const festival = events.find((e) => e.slug === slug && e.is_published) ?? null;

  let content: React.ReactNode;
  if (!festival && !settled) {
    content = <FestivalSkeleton />;
  } else if (!festival) {
    content = (
      <div className="mx-auto max-w-xl px-4 py-16">
        <SEO title="Festival not found — Ridgeloom" description="We couldn't find that festival." />
        <h1 className="sr-only">Festival not found</h1>
        <EmptyState
          icon={CalendarX}
          title="We couldn't find that festival"
          description="The link may be wrong, or that edition was taken down. Every festival we list is on the calendar."
          action={{ label: "Festival calendar", to: "/festivals" }}
        />
      </div>
    );
  } else {
    content = festival.kind === "riders_meet" ? <NermPage festival={festival} /> : <FestivalView festival={festival} events={events} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">{content}</div>
      <Footer />
    </div>
  );
};

function FestivalView({ festival: e, events }: { festival: NortheastEvent; events: NortheastEvent[] }) {
  // The app bar used to say "Explore" here (the page title is too long for it): it shows the festival's name once you scroll past it (R1.61b).
  const chrome = useMemo(() => (isNative() ? { title: e.name, largeTitle: true } : null), [e.name]);
  useAppChrome(chrome);
  const { data: around } = useFestivalPlaces(e);
  const upcoming = useMemo(() => activeEvents(events), [events]);
  const stage = eventLifecycle(e);
  const ended = stage === "concluded";
  const next = ended ? nextEditionOf(e, upcoming) : null;
  const others = upcoming.filter((o) => o.id !== e.id && o.id !== next?.id).slice(0, 4);
  const regional = e.match_radius_km > REGIONAL_RADIUS_KM;
  const lngLat: [number, number] | null = e.latitude != null && e.longitude != null ? [e.longitude, e.latitude] : null;
  const days = festivalDays(e);
  const canonical = `${publicOrigin()}${festivalPath(e)}`;
  const base = e.plan_destination.split(",")[0];
  const guide = guideForState(e.state);
  const gallery = festivalGallery(e);
  const crafts = festivalCrafts(e);
  const lead = gallery[0];
  // Share cards and search need an absolute URL; our own photos are stored as /images/festivals/….
  const shareImage = lead ? (lead.src.startsWith("/") ? `${publicOrigin()}${lead.src}` : lead.src) : undefined;

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: e.name, text: `${e.name}, ${formatEventDates(e)}`, url: canonical });
      } else {
        await navigator.clipboard.writeText(canonical);
        toast.success("Link copied.");
      }
    } catch {
      // The share sheet was closed; nothing to do.
    }
  };

  const downloadIcs = () => {
    const blob = new Blob([festivalIcs(e, canonical)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${e.slug}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const facts: [string, React.ReactNode][] = [
    ["Dates", formatEventDates(e)],
    ["How sure", dateStatusLabel(e.date_status)],
    ["Where", `${e.venue}, ${e.state}`],
    ["Stay in", e.plan_destination],
  ];
  const people = communityForEvent(e.community);
  if (e.community)
    facts.push([
      "Celebrated by",
      people ? (
        <Link key="c" to={communityPath(people)} className="text-primary hover:underline">
          {e.community}
        </Link>
      ) : (
        e.community
      ),
    ]);
  if (e.ticket_url) {
    facts.push([
      "Tickets",
      <a key="t" href={e.ticket_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
        Official site
      </a>,
    ]);
  }

  return (
    <>
      <SEO
        title={`${e.name} ${e.edition_year}, ${e.state} — dates and trip planning`}
        description={`${e.summary} ${formatEventDates(e)} at ${e.venue}.`}
        canonical={canonical}
        image={shareImage}
        type="article"
        // Event markup only when we stand behind the dates.
        jsonLd={
          e.date_status === "expected"
            ? undefined
            : {
                "@context": "https://schema.org",
                "@type": "Festival",
                name: `${e.name} ${e.edition_year}`,
                url: canonical,
                description: e.summary,
                startDate: e.start_date,
                endDate: e.end_date,
                eventStatus: "https://schema.org/EventScheduled",
                eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
                image: shareImage,
                location: {
                  "@type": "Place",
                  name: e.venue,
                  address: { "@type": "PostalAddress", addressRegion: e.state, addressCountry: "IN" },
                  geo: lngLat && !regional ? { "@type": "GeoCoordinates", latitude: lngLat[1], longitude: lngLat[0] } : undefined,
                },
              }
        }
      />

      <PageHeader
        entity
        back={{ to: "/festivals", label: "Festival calendar" }}
        eyebrow={`Festival · ${e.state}`}
        title={e.name}
        description={
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            {e.venue}
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {!ended && (
              <Button asChild>
                <Link to={planAroundHref(e)}>
                  <Navigation className="mr-2 h-4 w-4" aria-hidden="true" />
                  Plan a trip around this
                </Link>
              </Button>
            )}
            {!ended && (
              <Button variant="outline" onClick={downloadIcs}>
                <CalendarPlus className="mr-2 h-4 w-4" aria-hidden="true" />
                Add to calendar
              </Button>
            )}
            <Button variant="outline" size="icon" onClick={share} aria-label={`Share ${e.name}`}>
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        }
      >
        <div className="flex flex-wrap gap-2">
          <StatPill icon={CalendarDays} tone="amber" value={formatEventDates(e)} label={dateStatusLabel(e.date_status)} />
          <StatPill icon={Clock} tone="river" value={ended ? "Ended" : festivalWhen(e)} label={days === 1 ? "One day" : `${days} days`} />
          {e.community && <StatPill icon={Users} tone="forest" value={e.community} label="Celebrated by" />}
        </div>
      </PageHeader>

      <FestivalGallery images={gallery} name={e.name} state={e.state} />

      {(ended || e.date_status === "expected") && (
        <div className="mx-auto mb-6 w-full max-w-6xl px-4 sm:px-6">
          <p className="flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm text-foreground" role="note">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            {ended ? (
              next ? (
                <span>
                  This edition has ended. The next one is{" "}
                  <Link to={festivalPath(next)} className="font-medium text-primary hover:underline">
                    {formatEventDates(next)}
                  </Link>
                  .
                </span>
              ) : (
                "This edition has ended. We'll add the next one when its dates are announced."
              )
            ) : (
              "These are the dates it's usually held. This year's haven't been announced yet, so check before you book anything."
            )}
          </p>
        </div>
      )}

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-10 pt-4 sm:px-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-10 lg:col-span-2">
          <section aria-labelledby="about-title">
            <h2 id="about-title" className="mb-3 font-display text-2xl text-foreground">
              About {e.name}
            </h2>
            <p className="text-base leading-relaxed text-foreground/90">{e.summary}</p>
            {e.source_url && (
              <p className="mt-3 text-sm text-muted-foreground">
                Dates from{" "}
                <a href={e.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                  {hostOf(e.source_url)}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </p>
            )}
          </section>

          <section aria-labelledby="before-title">
            <h2 id="before-title" className="mb-3 font-display text-2xl text-foreground">
              Before you go
            </h2>
            <ul className="space-y-2.5 text-base leading-relaxed text-foreground/90">
              {e.travel_notes && <li>{e.travel_notes}</li>}
              <li>
                Base yourself in {base}. Rooms near festivals go early, so{" "}
                <Link to="/stays" className="font-medium text-primary hover:underline">
                  look for a stay
                </Link>{" "}
                once your dates are set.
              </li>
              <li>
                Check which{" "}
                <Link to={guide ? `${stateGuidePath(guide)}#permits` : "/permits"} className="font-medium text-primary hover:underline">
                  permits
                </Link>{" "}
                your route needs, and ask before photographing people or rituals.
              </li>
            </ul>
          </section>
        </div>

        <aside className="space-y-6" aria-label="Location and quick facts">
          {lngLat && !regional ? (
            <MapPanel title="Venue" heightClassName="h-64">
              <PlaceMap name={e.venue} lngLat={lngLat} />
            </MapPanel>
          ) : regional ? (
            <div className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
              <p className="mb-1 flex items-center gap-2 font-semibold text-foreground">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Across the region
              </p>
              Celebrated in towns and villages across {e.state}, not at a single venue.
            </div>
          ) : null}

          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Quick facts</h2>
            <dl className="divide-y divide-border text-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2">
                  <dt className="shrink-0 text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </aside>
      </div>

      <FestivalCrafts images={crafts} name={e.name} />
      <FestivalConvoys festival={e} ended={ended} />
      <FestivalRideStories festivalName={e.name} />

      {around && around.places.length > 0 && (
        <Section
          id="nearby"
          tone="muted"
          eyebrow={around.near ? "Within 100 km" : e.state}
          title={around.near ? `Make a trip of it: near ${base}` : `Places to see in ${e.state}`}
          description={around.near ? "Straight-line distance from the venue; the road is usually longer in the hills." : undefined}
          link={{ to: `/explore?state=${encodeURIComponent(e.state)}`, label: "All places in the state" }}
        >
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {around.places.map((p) => (
              <li key={p.id} className="flex">
                <PlaceCard
                  className="w-full"
                  name={p.name}
                  region={p.state ?? p.location}
                  kind={placeTypeLabel(p.category)}
                  season={p.best_time ?? undefined}
                  image={cardImage(p)}
                  trust={p.verification === "community" ? "community" : undefined}
                  tags={p.distanceKm != null ? [`About ${Math.max(1, Math.round(p.distanceKm))} km away`] : undefined}
                  to={placePath(p)}
                />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {others.length > 0 && (
        <Section id="coming-up" title="Also coming up" link={{ to: "/festivals", label: "Full calendar" }}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {others.map((o) => (
              <FestivalRow key={o.id} festival={o} />
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

export default Festival;
