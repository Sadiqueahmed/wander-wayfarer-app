/**
 * /cultures (P3.6): the Tribes & Cultures hub. Sourced community pages, plus
 * how to travel as a guest. Replaces the old cultural map (hand-drawn
 * "tribal regions" and hardcoded festival dates) and the phrase/etiquette
 * helper, whose phrases had no sources.
 */
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { PageHeader, Section } from "@/components/design";
import { COMMUNITIES, COMMUNITIES_CHECKED_ON, GUEST_BASICS, communityPath } from "@/data/communities";
import { formatCheckedOn } from "@/data/stateGuides";

const Cultures = () => (
  <div className="min-h-screen bg-background">
    <SEO
      title="Tribes and cultures of Northeast India — a guide for respectful visitors"
      description="Sourced pages on the Apatani, Khasi, Angami, Mizo and Lepcha: who they are, their festivals, and how to visit as a good guest."
    />
    <Header />
    <div className="pt-16 lg:pt-[4.5rem]">
      <PageHeader
        eyebrow="Explore"
        back={{ to: "/explore", label: "All places" }}
        title="Tribes and cultures"
        description="The Northeast is home to many peoples, each with its own language, faith, food and festivals. These pages help you meet them as a guest: who they are, when they celebrate, and what good manners look like. We're starting with five."
      />

      <Section id="communities" title="Communities">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {COMMUNITIES.map((c) => (
            <li key={c.slug} className="flex">
              <Link
                to={communityPath(c)}
                className="group flex w-full flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-foreground/30"
              >
                <span className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">{c.states.join(" · ")}</span>
                <span className="mt-2 font-display text-2xl text-foreground">{c.name}</span>
                <span className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{c.tagline}</span>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                  Read more
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="guest"
        tone="muted"
        title="Travelling as a guest"
        description="Good manners that hold across the region. Each community page adds its own."
      >
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GUEST_BASICS.map((b) => (
            <li key={b.title} className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold text-foreground">{b.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{b.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-muted-foreground">
          Permits come first: see{" "}
          <Link to="/permits#by-state" className="font-medium text-primary hover:underline">
            permits by state
          </Link>
          . Going for a festival? The{" "}
          <Link to="/festivals" className="font-medium text-primary hover:underline">
            festival calendar
          </Link>{" "}
          has dates and a trip planner for each.
        </p>
      </Section>

      <Section id="how" title="How these pages are written" width="narrow">
        <div className="space-y-3 text-base leading-relaxed text-foreground/90">
          <p>
            Every fact comes from a source listed at the bottom of its page: state tourism departments, UNESCO, the Ministry of Tourism, researchers
            and journalists. Where sources disagree, we say so. Phrases appear only where a source gives them. The pages were last checked on{" "}
            {formatCheckedOn(COMMUNITIES_CHECKED_ON)}.
          </p>
          <p>
            We describe; we don't speak for anyone. If you belong to one of these communities and something is wrong, missing or shouldn't be shared,
            please{" "}
            <Link to="/community" className="font-medium text-primary hover:underline">
              tell us
            </Link>
            . We'll fix it, and we'd like your help writing the next pages.
          </p>
        </div>
      </Section>
    </div>
    <Footer />
  </div>
);

export default Cultures;
