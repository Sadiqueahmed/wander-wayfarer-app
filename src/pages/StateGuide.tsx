/**
 * /explore/state/:slug (P3.5): one state's guide. Permits (sourced, with the
 * date we last checked), best season by month, road notes, must-sees linked
 * to their place pages, and the state's upcoming festivals.
 */
import { publicOrigin } from "@/lib/native/platform";
import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowRight, CalendarRange, ExternalLink, FileCheck2, MapPin, Navigation, Route } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, PageHeader, Section, StatPill } from "@/components/design";
import MustSeeGrid from "@/components/guides/MustSeeGrid";
import SourceList from "@/components/guides/SourceList";
import HelicopterCard from "@/components/guides/HelicopterCard";
import { TAWANG_HELICOPTER } from "@/data/airServices";
import { FestivalRow } from "@/components/home/Festivals";
import { Button } from "@/components/ui/button";
import { communitiesInState, communityPath } from "@/data/communities";
import {
  PERMIT_LABEL,
  STATE_GUIDES,
  bestMonthsLabel,
  formatCheckedOn,
  guideBySlug,
  stateGuidePath,
  type MonthRating,
  type StateGuide as Guide,
} from "@/data/stateGuides";
import { useExplorePlaces } from "@/hooks/useExplorePlaces";
import { useFestivalCalendar } from "@/hooks/useNortheastEvents";
import { activeEvents } from "@/lib/events/lifecycle";
import { MONTHS, MONTH_NAMES } from "@/lib/places";
import { cn } from "@/lib/utils";

const RATING: Record<MonthRating, { label: string; cell: string }> = {
  best: { label: "Best", cell: "bg-forest text-forest-foreground" },
  ok: { label: "Possible", cell: "bg-primary/20 text-foreground" },
  rough: { label: "Hard going", cell: "bg-muted text-muted-foreground" },
};

const PERMIT_TONE = { ilp: "amber", areas: "river", none: "forest" } as const;

/** Twelve month cells, coloured by how good the month is for a road trip. */
const SeasonStrip = ({ months }: { months: MonthRating[] }) => {
  const thisMonth = new Date().getMonth();
  return (
    <div>
      <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-12" aria-label="Month by month">
        {months.map((r, i) => (
          <li
            key={MONTHS[i]}
            className={cn(
              "flex flex-col items-center rounded-lg py-2 text-xs font-semibold",
              RATING[r].cell,
              i === thisMonth && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
            )}
          >
            <span aria-hidden="true">{MONTHS[i]}</span>
            <span className="sr-only">
              {MONTH_NAMES[i]}: {RATING[r].label}
              {i === thisMonth ? " (this month)" : ""}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
        {(Object.keys(RATING) as MonthRating[]).map((r) => (
          <span key={r} className="inline-flex items-center gap-1.5">
            <span className={cn("h-2.5 w-2.5 rounded-sm", RATING[r].cell)} />
            {RATING[r].label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm ring-2 ring-foreground" />
          This month
        </span>
      </p>
    </div>
  );
};

const StateGuidePage = () => {
  const { slug } = useParams<{ slug: string }>();
  const guide = guideBySlug(slug);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        {guide ? (
          <GuideView guide={guide} />
        ) : (
          <div className="mx-auto max-w-xl px-4 py-16">
            <SEO title="State guide not found — Ridgeloom" description="We couldn't find that state guide." />
            <h1 className="sr-only">State guide not found</h1>
            <EmptyState
              icon={MapPin}
              title="We couldn't find that state"
              description="There's a guide for each of the eight Northeast states."
              action={{ label: "Explore the Northeast", to: "/explore" }}
            />
            <StateLinks className="mt-8 justify-center" />
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

const StateLinks = ({ current, className }: { current?: string; className?: string }) => (
  <ul className={cn("flex flex-wrap gap-2", className)}>
    {STATE_GUIDES.filter((g) => g.slug !== current).map((g) => (
      <li key={g.slug}>
        <Link
          to={stateGuidePath(g)}
          className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-foreground hover:border-foreground/30"
        >
          {g.state}
        </Link>
      </li>
    ))}
  </ul>
);

function GuideView({ guide: g }: { guide: Guide }) {
  const { data: places = [] } = useExplorePlaces();
  const { events } = useFestivalCalendar();
  const bySlug = useMemo(() => new Map(places.map((p) => [p.slug, p])), [places]);
  const inState = places.filter((p) => p.state === g.state);
  const festivals = useMemo(() => activeEvents(events).filter((e) => e.state === g.state).slice(0, 4), [events, g.state]);
  const canonical = `${publicOrigin()}${stateGuidePath(g)}`;
  const bestMonths = bestMonthsLabel(g.season.months);
  const exploreHref = `/explore?state=${encodeURIComponent(g.state)}`;
  const hasGates = g.state === "Arunachal Pradesh" || g.state === "Nagaland";
  const communities = communitiesInState(g.state);
  const helicopter = g.state === TAWANG_HELICOPTER.state;

  return (
    <>
      <SEO
        title={`${g.state} road trip guide — permits, best season and roads`}
        description={`${g.tagline} ${g.permits.summary} Best time: ${g.season.summary}`}
        canonical={canonical}
        type="article"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: `${g.state} road trip guide`,
          description: g.intro,
          url: canonical,
          dateModified: g.checkedOn,
          about: { "@type": "State", name: g.state, containedInPlace: { "@type": "Country", name: "India" } },
        }}
      />

      <PageHeader
        entity
        back={{ to: "/explore", label: "Explore" }}
        eyebrow="State guide"
        title={g.state}
        description={g.intro}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to={`/plan?to=${encodeURIComponent(g.state)}`}>
                <Navigation className="mr-2 h-4 w-4" aria-hidden="true" />
                Plan a trip
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to={exploreHref}>
                <MapPin className="mr-2 h-4 w-4" aria-hidden="true" />
                {inState.length > 0 ? `${inState.length} places` : "Places"}
              </Link>
            </Button>
          </div>
        }
      >
        <div className="flex flex-wrap gap-2">
          <StatPill icon={FileCheck2} tone={PERMIT_TONE[g.permits.indians]} value={PERMIT_LABEL[g.permits.indians]} label="Indian visitors" />
          {bestMonths && <StatPill icon={CalendarRange} tone="forest" value={bestMonths} label="Best months" />}
          <StatPill icon={Route} tone="river" value={g.road.gateway.split(/[,(]/)[0].trim()} label="Way in" />
        </div>
      </PageHeader>

      {g.advisory && (
        <div className="mx-auto mb-6 w-full max-w-6xl px-4 sm:px-6">
          <div className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-foreground" role="note">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
            <div>
              <p>{g.advisory.text}</p>
              <a
                href={g.advisory.source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                {g.advisory.source.label}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-12 pt-4 sm:px-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-12 lg:col-span-2">
          <section id="permits" aria-labelledby="permits-title" className="scroll-mt-24">
            <h2 id="permits-title" className="mb-3 font-display text-2xl text-foreground">
              Permits
            </h2>
            <p className="mb-3 text-base font-medium text-foreground">{g.permits.summary}</p>
            <ul className="list-disc space-y-2 pl-5 text-base leading-relaxed text-foreground/90 marker:text-muted-foreground">
              {g.permits.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            <div className="mt-4 rounded-xl border border-border bg-card p-4 text-sm">
              <p className="mb-1 font-semibold text-foreground">Foreign nationals</p>
              <p className="text-foreground/90">{g.permits.foreigners}</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {g.permits.apply && (
                <Button asChild>
                  <a href={g.permits.apply.url} target="_blank" rel="noopener noreferrer">
                    {g.permits.apply.label}
                    <ExternalLink className="ml-2 h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </Button>
              )}
              {hasGates && (
                <Button variant="outline" asChild>
                  <Link to="/permits#ilp-gates">Check gates on the map</Link>
                </Button>
              )}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Permit rules and fees change. We last checked them against official sources on {formatCheckedOn(g.checkedOn)}; confirm on the
              official portal before you travel.
            </p>
            <SourceList sources={g.permits.sources} checkedOn={g.checkedOn} />
          </section>

          <section id="season" aria-labelledby="season-title" className="scroll-mt-24">
            <h2 id="season-title" className="mb-3 font-display text-2xl text-foreground">
              When to go
            </h2>
            <p className="mb-4 text-base text-foreground/90">{g.season.summary}</p>
            <SeasonStrip months={g.season.months} />
            <ul className="mt-4 list-disc space-y-2 pl-5 text-base leading-relaxed text-foreground/90 marker:text-muted-foreground">
              {g.season.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </section>

          <section id="roads" aria-labelledby="roads-title" className="scroll-mt-24">
            <h2 id="roads-title" className="mb-3 font-display text-2xl text-foreground">
              Road notes
            </h2>
            <p className="mb-3 text-base text-foreground/90">
              <span className="font-medium text-foreground">Way in:</span> {g.road.gateway}
            </p>
            <ul className="list-disc space-y-2 pl-5 text-base leading-relaxed text-foreground/90 marker:text-muted-foreground">
              {g.road.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted-foreground">
              Riding today? See{" "}
              <Link to="/road" className="font-medium text-primary hover:underline">
                road conditions and emergency help
              </Link>
              .
            </p>
            <SourceList sources={g.road.sources ?? []} checkedOn={g.checkedOn} />
          </section>

          {helicopter && (
            <HelicopterCard intro="For when Sela is snowed in, or you can't spend two days on the road. You can also ride in and fly out." />
          )}
        </div>

        <aside className="hidden space-y-6 lg:block" aria-label="On this page">
          <nav className="rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-[5.5rem]" aria-label="Sections">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">On this page</h2>
            <ul className="space-y-2 text-sm">
              {[
                ["#permits", "Permits"],
                ["#season", "When to go"],
                ["#roads", "Road notes"],
                ...(helicopter ? [[`#${TAWANG_HELICOPTER.id}`, "Helicopter to Tawang"]] : []),
                ["#must-see", "Must-sees"],
                ...(festivals.length > 0 ? [["#festivals", "Festivals"]] : []),
              ].map(([href, label]) => (
                <li key={href}>
                  <a href={href} className="font-medium text-foreground hover:text-primary">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-border pt-4 text-xs text-muted-foreground">
              Something out of date? Tell us in the{" "}
              <Link to="/community" className="text-primary hover:underline">
                community
              </Link>
              .
            </p>
          </nav>
        </aside>
      </div>

      <Section
        id="must-see"
        tone="muted"
        eyebrow={g.state}
        title="Must-sees"
        link={inState.length > 0 ? { to: exploreHref, label: `All ${inState.length} places` } : undefined}
      >
        <MustSeeGrid items={g.mustSees} bySlug={bySlug} />
      </Section>

      {festivals.length > 0 && (
        <Section id="festivals" title={`Festivals in ${g.state}`} link={{ to: `/festivals?state=${encodeURIComponent(g.state)}`, label: "Festival calendar" }}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {festivals.map((f) => (
              <FestivalRow key={f.id} festival={f} />
            ))}
          </div>
        </Section>
      )}

      {communities.length > 0 && (
        <Section id="communities" title={`People of ${g.state}`} link={{ to: "/cultures", label: "Tribes and cultures" }}>
          <ul className="grid gap-3 sm:grid-cols-2">
            {communities.map((c) => (
              <li key={c.slug}>
                <Link
                  to={communityPath(c)}
                  className="group flex h-full items-start justify-between gap-3 rounded-2xl border border-border bg-card p-5 hover:border-foreground/30"
                >
                  <span>
                    <span className="block font-display text-lg text-foreground">{c.name}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{c.tagline}</span>
                  </span>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section id="other-states" title="Other state guides" tone="muted">
        <StateLinks current={g.slug} />
      </Section>
    </>
  );
}

export default StateGuidePage;
