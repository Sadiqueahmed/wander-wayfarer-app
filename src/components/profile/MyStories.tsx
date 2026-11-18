/**
 * Profile → Trips: the stories you've written, published and drafts, so a
 * writer can find their own work again (website finishing pass, 2026-11-18).
 */
import { Link } from "react-router-dom";
import { BookOpen, PenLine } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyStories } from "@/hooks/useTravelStories";

const MyStories = () => {
  const { data = [], isLoading } = useMyStories();

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
          Your stories
        </CardTitle>
        <Link
          to="/stories/write"
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <PenLine className="h-4 w-4" aria-hidden="true" />
          Write one
        </Link>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You haven't written a story yet. A ride, a homestay, a road that surprised you: it all counts.
          </p>
        ) : (
          <ul className="divide-y divide-border" data-testid="my-stories">
            {data.map((s) => (
              <li key={s.id}>
                <Link
                  to={s.is_published ? `/stories/${s.slug}` : `/stories/write?edit=${s.slug}`}
                  className="group flex items-center gap-3 py-2.5"
                >
                  {s.cover_image ? (
                    <img src={s.cover_image} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" loading="lazy" decoding="async" />
                  ) : (
                    <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground group-hover:underline">{s.title || "Untitled"}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {s.is_published ? "Published" : "Draft"} ·{" "}
                      {new Date(s.updated_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};

export default MyStories;
