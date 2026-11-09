/** A story in a grid: cover, place, title, summary, author and read time. The whole card links. */
import { Link } from "react-router-dom";
import { BookOpen, Clock, Heart, Star } from "lucide-react";
import { CardMedia } from "@/components/design";
import { categoryLabel } from "@/lib/stories";
import type { Story } from "@/hooks/useTravelStories";

const StoryCard = ({ story: s }: { story: Story }) => (
  <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-[var(--shadow-md)] focus-within:ring-2 focus-within:ring-ring">
    <CardMedia
      image={s.cover_image ? { src: s.cover_image, alt: "" } : null}
      fallbackIcon={BookOpen}
      topLeft={
        s.is_featured ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-paper/95 px-2.5 py-1 text-[11px] font-semibold text-espresso">
            <Star className="h-3 w-3" aria-hidden="true" /> Featured
          </span>
        ) : null
      }
    />
    <div className="flex flex-1 flex-col gap-2 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
        {[s.state, categoryLabel(s.category)].filter(Boolean).join(" · ")}
      </p>
      <h3 className="font-display text-xl leading-snug text-foreground">
        <Link to={`/stories/${s.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
          {s.title}
        </Link>
      </h3>
      {s.excerpt && <p className="line-clamp-2 text-sm leading-relaxed text-foreground/80">{s.excerpt}</p>}
      <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
        {s.author?.full_name && <span>By {s.author.full_name}</span>}
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" aria-hidden="true" /> {s.read_time_min ?? 1} min read
        </span>
        {!!s.likes_count && (
          <span className="inline-flex items-center gap-1">
            <Heart className="h-3 w-3" aria-hidden="true" /> {s.likes_count}
          </span>
        )}
      </p>
    </div>
  </article>
);

export default StoryCard;
