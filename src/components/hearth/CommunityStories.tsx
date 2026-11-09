/**
 * Community → Stories (P6.1): travellers' published write-ups (`guides`).
 * P6.6 turns Guides into Stories fully; until then "See all" goes to /guides.
 */
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Clock, PenLine } from "lucide-react";
import { useGuides } from "@/hooks/useGuides";
import { CardMedia, EmptyState } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";

const SHOWN = 6;

const CommunityStories = () => {
  const { data: guides = [], isLoading, isError } = useGuides();
  const shown = guides.slice(0, SHOWN);

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">Road trips, rides and places, written up by the people who went.</p>
      <Link
        to="/guides/write"
        className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition-opacity hover:opacity-85"
      >
        <PenLine className="h-4 w-4" aria-hidden="true" /> Write a story
      </Link>
    </div>
  );

  if (isLoading) {
    return (
      <div className="space-y-5">
        {header}
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {header}
      {isError ? (
        <EmptyState icon={BookOpen} title="Couldn't load stories" description="Check your connection and try again." />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No stories yet"
          description="Rode somewhere worth telling? Write the first story from the Northeast."
          action={{ label: "Write a story", to: "/guides/write" }}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {shown.map((g) => (
              <article
                key={g.id}
                className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-[var(--shadow-md)] focus-within:ring-2 focus-within:ring-ring"
              >
                <CardMedia image={g.cover_image ? { src: g.cover_image, alt: "" } : null} fallbackIcon={BookOpen} />
                <div className="flex flex-1 flex-col gap-2 p-4">
                  {g.state && (
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">{g.state}</p>
                  )}
                  <h3 className="font-display text-xl leading-snug text-foreground">
                    <Link to={`/guides/${g.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                      {g.title}
                    </Link>
                  </h3>
                  {g.excerpt && <p className="line-clamp-2 text-sm leading-relaxed text-foreground/80">{g.excerpt}</p>}
                  <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
                    {g.author?.full_name && <span>By {g.author.full_name}</span>}
                    {g.read_time_min > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" /> {g.read_time_min} min read
                      </span>
                    )}
                  </p>
                </div>
              </article>
            ))}
          </div>
          {guides.length > SHOWN && (
            <div className="text-center">
              <Link
                to="/guides"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                See all {guides.length} stories <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default CommunityStories;
