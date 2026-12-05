/**
 * /stories (P6.6): travellers' stories from the Northeast. Replaces /guides.
 * Filter by kind and state, search, your own drafts, and "Write a story".
 * Editorial layout: a lead story, a pair, then the grid. Filtered results are a
 * plain grid. With nothing published, an invitation to write the first one.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Camera, Mountain, PenLine, Tent } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, FilterBar, PageHeader } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import StoryCard from "@/components/stories/StoryCard";
import { useAuth } from "@/hooks/useAuth";
import { useMyStories, useStoryList, type Story } from "@/hooks/useTravelStories";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { NE_STATES } from "@/lib/places";
import { pickLead, STORY_CATEGORIES } from "@/lib/stories";

const writeClass =
  "inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition-opacity hover:opacity-85";

const Stories = () => {
  const { user } = useAuth();
  const [category, setCategory] = useState("all");
  const [state, setState] = useState("all");
  const [search, setSearch] = useState("");
  const query = useDebouncedValue(search.trim(), 300);
  const { data: stories = [], isLoading, isError } = useStoryList({
    category,
    state: state === "all" ? undefined : state,
    search: query,
  });
  const mine = useMyStories();
  const drafts = (mine.data ?? []).filter((s) => !s.is_published);
  const filtered = category !== "all" || state !== "all" || !!query;
  const writeHref = user ? "/stories/write" : "/auth?redirect=%2Fstories%2Fwrite";

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Stories from the road: Northeast India rides and trips"
        description="Rides, road trips, food and places in Northeast India, written up by the travellers who went. Read them, or write your own."
      />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          eyebrow="Stories"
          title="Stories from the road"
          description="Rides, road trips, food and places across the Northeast, written up by the people who went."
          actions={
            <Link to={writeHref} className={writeClass}>
              <PenLine className="h-4 w-4" aria-hidden="true" /> Write a story
            </Link>
          }
        >
          <FilterBar
            label="Filter by kind"
            options={[{ value: "all", label: "All" }, ...STORY_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))]}
            value={category}
            onChange={setCategory}
            search={{ value: search, onChange: setSearch, placeholder: "Search stories" }}
            trailingBesideSearch
            trailing={
              <select
                aria-label="Filter by state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="h-10 rounded-full border border-input bg-card px-3.5 text-base text-foreground desk:h-9 desk:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All states</option>
                {NE_STATES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            }
          />
        </PageHeader>

        <div className="mx-auto w-full max-w-6xl space-y-10 px-4 pb-16 sm:px-6">
          {drafts.length > 0 && (
            <section aria-labelledby="drafts-h" className="rounded-2xl border border-dashed border-border bg-card p-4">
              <h2 id="drafts-h" className="text-sm font-semibold text-foreground">
                Your drafts
              </h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {drafts.map((d) => (
                  <li key={d.id}>
                    <Link to={`/stories/write?edit=${d.slug}`} className="inline-flex rounded-full border border-border px-3 py-1 text-sm hover:border-foreground/30">
                      {d.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-72 rounded-2xl" />
              ))}
            </div>
          ) : isError ? (
            <EmptyState icon={BookOpen} title="Couldn't load stories" description="Check your connection and try again." />
          ) : stories.length === 0 ? (
            filtered ? (
              <EmptyState icon={BookOpen} title="No stories match" description="Try another kind or state, or clear the search." />
            ) : (
              <FirstStories writeHref={writeHref} />
            )
          ) : filtered ? (
            <Grid stories={stories} />
          ) : (
            <Editorial stories={stories} />
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

const Grid = ({ stories }: { stories: Story[] }) => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {stories.map((s) => (
      <StoryCard key={s.id} story={s} />
    ))}
  </div>
);

/** A lead story, then a pair, then the grid: some rhythm instead of one uniform wall. */
const Editorial = ({ stories }: { stories: Story[] }) => {
  const lead = pickLead(stories)!;
  const rest = stories.filter((s) => s.id !== lead.id);
  const pair = rest.slice(0, 2);
  const more = rest.slice(2);
  return (
    <div className="space-y-6">
      <StoryCard story={lead} lead />
      {pair.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
          {pair.map((s) => (
            <StoryCard key={s.id} story={s} />
          ))}
        </div>
      )}
      {more.length > 0 && (
        <section aria-labelledby="more-stories-h" className="space-y-4 pt-4">
          <h2 id="more-stories-h" className="font-display text-2xl text-foreground">
            More from the road
          </h2>
          <Grid stories={more} />
        </section>
      )}
    </div>
  );
};

const PROMPTS = [
  { icon: Mountain, title: "A ride", text: "The road, the passes, where you stopped for tea, what you'd do differently." },
  { icon: Tent, title: "A place or a stay", text: "A village, a homestay, a festival: what it was really like, and how to be a good guest." },
  { icon: Camera, title: "Your own photos", text: "Pictures you took yourself. No stock photos: riders can tell." },
];

/** Nothing published yet: an honest invitation, not filler. */
const FirstStories = ({ writeHref }: { writeHref: string }) => (
  <section aria-labelledby="first-stories-h" className="rounded-3xl border border-border bg-card px-5 py-10 sm:px-10 sm:py-14" data-testid="first-stories">
    <h2 id="first-stories-h" className="max-w-2xl font-display text-3xl leading-tight text-foreground text-balance sm:text-4xl">
      The first stories from the road are still being written.
    </h2>
    <p className="mt-3 max-w-xl text-muted-foreground">
      Rode somewhere in the Northeast? Write it up. The next rider heading that way will thank you.
    </p>
    <ul className="mt-8 grid gap-4 sm:grid-cols-3">
      {PROMPTS.map(({ icon: Icon, title, text }) => (
        <li key={title} className="rounded-2xl bg-clay/10 p-4">
          <Icon className="h-5 w-5 text-clay" aria-hidden="true" />
          <p className="mt-2 font-semibold text-foreground">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
        </li>
      ))}
    </ul>
    <Link
      to={writeHref}
      className="mt-8 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
    >
      <PenLine className="h-4 w-4" aria-hidden="true" /> Write the first story
    </Link>
  </section>
);

export default Stories;
