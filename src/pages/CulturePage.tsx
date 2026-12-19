/**
 * /cultures/:slug (P3.6): one community's page, written for visitors who want
 * to be good guests. Every fact is sourced on the page; see src/data/communities.ts.
 */
import { publicOrigin } from "@/lib/native/platform";
import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { BookOpen, HandHeart, Home, Navigation, Users } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, PageHeader, Section, StatPill } from "@/components/design";
import MustSeeGrid from "@/components/guides/MustSeeGrid";
import SourceList from "@/components/guides/SourceList";
import { FestivalRow } from "@/components/home/Festivals";
import { Button } from "@/components/ui/button";
import { COMMUNITIES, communityBySlug, communityPath, type Community } from "@/data/communities";
import { formatCheckedOn, guideForState, stateGuidePath } from "@/data/stateGuides";
import { useExplorePlaces } from "@/hooks/useExplorePlaces";
import { useFestivalCalendar } from "@/hooks/useNortheastEvents";
import { activeEvents } from "@/lib/events/lifecycle";
import { cn } from "@/lib/utils";

const CulturePage = () => {
  const { slug } = useParams<{ slug: string }>();
  const community = communityBySlug(slug);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        {community ? (
          <CommunityView c={community} />
        ) : (
          <div className="mx-auto max-w-xl px-4 py-16">
            <SEO title="Community not found — Ridgeloom" description="We couldn't find that community page." />
            <h1 className="sr-only">Community not found</h1>
            <EmptyState
              icon={Users}
              title="We couldn't find that page"
              description="We're adding communities one at a time, each sourced and checked."
              action={{ label: "Tribes and cultures", to: "/cultures" }}
            />
            <CommunityLinks className="mt-8 justify-center" />
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

const CommunityLinks = ({ current, className }: { current?: string; className?: string }) => (
  <ul className={cn("flex flex-wrap gap-2", className)}>
    {COMMUNITIES.filter((c) => c.slug !== current).map((c) => (
      <li key={c.slug}>
        <Link
          to={communityPath(c)}
          className="inline-flex h-11 items-center rounded-full border border-border bg-card px-3.5 desk:h-9 text-sm font-medium text-foreground hover:border-foreground/30"
        >
          {c.name}
        </Link>
      </li>
    ))}
  </ul>
);

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="list-disc space-y-2 pl-5 text-base leading-relaxed text-foreground/90 marker:text-muted-foreground">
    {items.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
);

function CommunityView({ c }: { c: Community }) {
  const { data: places = [] } = useExplorePlaces();
  const { events } = useFestivalCalendar();
  const bySlug = useMemo(() => new Map(places.map((p) => [p.slug, p])), [places]);
  const upcoming = useMemo(
    () => activeEvents(events).filter((e) => e.community && c.eventCommunities.includes(e.community)).slice(0, 4),
    [events, c.eventCommunities],
  );
  const guides = c.states.map((s) => guideForState(s)).filter((g) => g !== undefined);
  const canonical = `${publicOrigin()}${communityPath(c)}`;

  const toc: [string, string][] = [
    ...c.about.map((s, i): [string, string] => [`#about-${i}`, s.heading]),
    ["#festivals", "Festivals"],
    ["#guest", "Being a good guest"],
    ...(c.phrases ? [["#phrases", "A few words"] as [string, string]] : []),
    ["#places", "Where to go"],
    ["#sources", "Sources"],
  ];

  return (
    <>
      <SEO
        title={`The ${c.name} people — festivals, etiquette and visiting respectfully`}
        description={`${c.tagline} ${c.intro}`.slice(0, 300)}
        canonical={canonical}
        type="article"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: `The ${c.name}: a guide for visitors`,
          description: c.intro,
          url: canonical,
          dateModified: c.checkedOn,
          citation: c.sources.map((s) => s.url),
        }}
      />

      <PageHeader
        entity
        back={{ to: "/cultures", label: "Tribes and cultures" }}
        eyebrow="Tribes and cultures"
        title={c.name}
        description={c.intro}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to={`/plan?to=${encodeURIComponent(c.states[0])}`}>
                <Navigation className="mr-2 h-4 w-4" aria-hidden="true" />
                Plan a trip
              </Link>
            </Button>
            {guides.map((g) => (
              <Button key={g.slug} variant="outline" asChild>
                <Link to={stateGuidePath(g)}>
                  <BookOpen className="mr-2 h-4 w-4" aria-hidden="true" />
                  {g.state} guide
                </Link>
              </Button>
            ))}
          </div>
        }
      >
        <div className="flex flex-wrap gap-2">
          <StatPill icon={Home} tone="forest" value={c.homeland.split(",")[0]} label="Homeland" />
          {c.selfName && <StatPill icon={Users} tone="river" value={c.selfName} label="Their own name" />}
        </div>
      </PageHeader>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-12 pt-4 sm:px-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-12 lg:col-span-2">
          {c.about.map((s, i) => (
            <section key={s.heading} id={`about-${i}`} aria-labelledby={`about-${i}-title`} className="scroll-mt-24">
              <h2 id={`about-${i}-title`} className="mb-3 font-display text-2xl text-foreground">
                {s.heading}
              </h2>
              <div className="space-y-3 text-base leading-relaxed text-foreground/90">
                {s.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </section>
          ))}

          <section id="festivals" aria-labelledby="festivals-title" className="scroll-mt-24">
            <h2 id="festivals-title" className="mb-3 font-display text-2xl text-foreground">
              Festivals
            </h2>
            <ul className="space-y-3">
              {c.festivals.map((f) => (
                <li key={f.name} className="rounded-xl border border-border bg-card p-4">
                  <p className="font-semibold text-foreground">
                    {f.name} <span className="font-normal text-muted-foreground">· {f.when}</span>
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-foreground/90">{f.note}</p>
                </li>
              ))}
            </ul>
            {upcoming.length > 0 && (
              <div className="mt-6">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.15em] text-muted-foreground">Coming up</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {upcoming.map((e) => (
                    <FestivalRow key={e.id} festival={e} />
                  ))}
                </div>
              </div>
            )}
            <p className="mt-4 text-sm text-muted-foreground">
              Dates move with village and lunar calendars. Check the{" "}
              <Link to="/festivals" className="font-medium text-primary hover:underline">
                festival calendar
              </Link>{" "}
              and confirm locally before you plan around one.
            </p>
          </section>

          <section id="guest" aria-labelledby="guest-title" className="scroll-mt-24">
            <h2 id="guest-title" className="mb-3 flex items-center gap-2 font-display text-2xl text-foreground">
              <HandHeart className="h-5 w-5 text-forest" aria-hidden="true" />
              Being a good guest
            </h2>
            <Bullets items={c.guestNotes} />
            <p className="mt-4 text-sm text-muted-foreground">
              More that holds across the region:{" "}
              <Link to="/cultures#guest" className="font-medium text-primary hover:underline">
                travelling as a guest
              </Link>
              .
            </p>
          </section>

          {c.phrases && (
            <section id="phrases" aria-labelledby="phrases-title" className="scroll-mt-24">
              <h2 id="phrases-title" className="mb-3 font-display text-2xl text-foreground">
                A few words
              </h2>
              <dl className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {c.phrases.items.map((p) => (
                  <div key={p.local} className="flex items-baseline justify-between gap-4 px-4 py-3">
                    <dt className="text-sm text-muted-foreground">{p.english}</dt>
                    <dd className="font-semibold text-foreground" lang={c.phrases.lang}>
                      {p.local}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-sm text-muted-foreground">
                From{" "}
                <a href={c.phrases.source.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  {c.phrases.source.label}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                .
              </p>
            </section>
          )}
        </div>

        <aside className="hidden space-y-6 lg:block" aria-label="On this page">
          <nav className="rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-[5.5rem]" aria-label="Sections">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">On this page</h2>
            <ul className="space-y-2 text-sm">
              {toc.map(([href, label]) => (
                <li key={href}>
                  <a href={href} className="font-medium text-foreground hover:text-primary">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-border pt-4 text-xs text-muted-foreground">
              Are you {c.name}, or do you know better? Tell us what to fix in the{" "}
              <Link to="/community" className="text-primary hover:underline">
                community
              </Link>
              .
            </p>
          </nav>
        </aside>
      </div>

      <Section id="places" tone="muted" eyebrow={c.homeland} title="Where to go">
        <MustSeeGrid items={c.places} bySlug={bySlug} />
      </Section>

      <Section id="sources" title="Sources" width="narrow">
        <p className="text-base text-foreground/90">
          This page was written by Ridgeloom from the sources below and last checked on {formatCheckedOn(c.checkedOn)}. It describes; it doesn't speak
          for the {c.name}. If something is wrong or missing, especially if you are {c.name}, please{" "}
          <Link to="/community" className="font-medium text-primary hover:underline">
            tell us
          </Link>
          .
        </p>
        <SourceList sources={c.sources} checkedOn={c.checkedOn} />
      </Section>

      <Section id="other-communities" title="Other communities" tone="muted">
        <CommunityLinks current={c.slug} />
      </Section>
    </>
  );
}

export default CulturePage;
