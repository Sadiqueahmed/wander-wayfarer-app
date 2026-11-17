/**
 * Community → Stories (P6.1, P6.6): the latest travellers' stories, with
 * "Write a story" and "See all" to /stories.
 */
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, PenLine } from "lucide-react";
import { useStoryList } from "@/hooks/useTravelStories";
import { EmptyState } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import StoryCard from "@/components/stories/StoryCard";

const SHOWN = 6;

const CommunityStories = () => {
  const { data: stories = [], isLoading, isError } = useStoryList();
  const shown = stories.slice(0, SHOWN);

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">Road trips, rides and places, written up by the people who went.</p>
      <Link
        to="/stories/write"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition-opacity hover:opacity-85"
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
          action={{ label: "Write a story", to: "/stories/write" }}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {shown.map((s) => (
              <StoryCard key={s.id} story={s} />
            ))}
          </div>
          <div className="text-center">
            <Link to="/stories" className="inline-flex min-h-10 desk:min-h-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              {stories.length > SHOWN ? `See all ${stories.length} stories` : "Go to Stories"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </>
      )}
    </div>
  );
};

export default CommunityStories;
