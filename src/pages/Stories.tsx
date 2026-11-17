/**
 * /stories (P6.6): travellers' stories from the Northeast. Replaces /guides.
 * Filter by kind and state, search, your own drafts, and "Write a story".
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, PenLine } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, FilterBar, PageHeader } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import StoryCard from "@/components/stories/StoryCard";
import { useAuth } from "@/hooks/useAuth";
import { useMyStories, useStoryList } from "@/hooks/useTravelStories";
import { NE_STATES } from "@/lib/places";
import { STORY_CATEGORIES } from "@/lib/stories";

const writeClass =
  "inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition-opacity hover:opacity-85";

const Stories = () => {
  const { user } = useAuth();
  const [category, setCategory] = useState("all");
  const [state, setState] = useState("all");
  const [search, setSearch] = useState("");
  const { data: stories = [], isLoading, isError } = useStoryList({
    category,
    state: state === "all" ? undefined : state,
    search,
  });
  const mine = useMyStories();
  const drafts = (mine.data ?? []).filter((s) => !s.is_published);
  const filtered = category !== "all" || state !== "all" || !!search.trim();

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
            <Link to={user ? "/stories/write" : "/auth?redirect=%2Fstories%2Fwrite"} className={writeClass}>
              <PenLine className="h-4 w-4" aria-hidden="true" /> Write a story
            </Link>
          }
        >
          <div className="space-y-3">
            <FilterBar
              label="Filter by kind"
              options={[{ value: "all", label: "All" }, ...STORY_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))]}
              value={category}
              onChange={setCategory}
              search={{ value: search, onChange: setSearch, placeholder: "Search stories" }}
            />
            <FilterBar
              label="Filter by state"
              options={[{ value: "all", label: "All states" }, ...NE_STATES.map((s) => ({ value: s.value, label: s.label }))]}
              value={state}
              onChange={setState}
            />
          </div>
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
            <EmptyState
              icon={BookOpen}
              title={filtered ? "No stories match" : "No stories yet"}
              description={filtered ? "Try another kind or state, or clear the search." : "Rode somewhere worth telling? Write the first story from the Northeast."}
              action={filtered ? undefined : { label: "Write a story", to: "/stories/write" }}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stories.map((s) => (
                <StoryCard key={s.id} story={s} />
              ))}
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Stories;
