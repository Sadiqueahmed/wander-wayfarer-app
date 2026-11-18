/**
 * A story in a grid. The whole card links.
 * - With a cover: the photo, then place, title, summary and the writer.
 * - Without one: a text-led card, its summary as a serif pull-quote on a warm
 *   tone, so a mixed grid looks intended instead of having empty photo slots.
 * - `lead`: the big first story on /stories, photo beside the text from lg up.
 */
import { Link } from "react-router-dom";
import { Clock, Heart, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { categoryLabel } from "@/lib/stories";
import { cn } from "@/lib/utils";
import type { Story } from "@/hooks/useTravelStories";

interface Props {
  story: Story;
  lead?: boolean;
}

const Featured = () => (
  <span className="inline-flex items-center gap-1 rounded-full bg-paper/95 px-2.5 py-1 text-[11px] font-semibold text-espresso">
    <Star className="h-3 w-3" aria-hidden="true" /> Featured
  </span>
);

const StoryCard = ({ story: s, lead = false }: Props) => {
  const eyebrow = [s.state, categoryLabel(s.category)].filter(Boolean).join(" · ");
  const author = s.author?.full_name?.trim() || "Ridgeloom traveller";
  const cover = s.cover_image;

  return (
    <article
      data-testid={lead ? "story-lead" : "story-card"}
      className={cn(
        "group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-[var(--shadow-md)] focus-within:ring-2 focus-within:ring-ring",
        lead && cover && "lg:flex-row",
      )}
    >
      {cover ? (
        <div className={cn("relative overflow-hidden bg-espresso", lead ? "aspect-[4/3] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[22rem] lg:w-3/5" : "aspect-[3/2]")}>
          <img
            src={cover}
            alt=""
            loading={lead ? "eager" : "lazy"}
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
          {s.is_featured && (
            <div className="absolute left-3 top-3">
              <Featured />
            </div>
          )}
        </div>
      ) : (
        // Text-led: the summary as a pull-quote where the photo would be.
        <div className={cn("relative bg-clay/10 px-5 pb-5 pt-6", lead && "sm:px-8 sm:pt-10")}>
          {s.is_featured && (
            <div className="mb-3">
              <Featured />
            </div>
          )}
          <span aria-hidden="true" className="block font-display text-5xl leading-none text-clay/60">
            “
          </span>
          <p
            className={cn(
              "-mt-3 font-display italic leading-snug text-foreground/85",
              lead ? "line-clamp-4 text-2xl sm:text-3xl" : "line-clamp-3 text-lg",
            )}
          >
            {s.excerpt || s.title}
          </p>
        </div>
      )}

      <div className={cn("flex flex-1 flex-col gap-2 p-4", lead && "sm:p-6 lg:justify-center lg:p-8")}>
        {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>}
        <h3 className={cn("font-display leading-snug text-foreground text-balance [overflow-wrap:anywhere]", lead ? "text-2xl sm:text-4xl" : "text-xl")}>
          <Link to={`/stories/${s.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {s.title}
          </Link>
        </h3>
        {cover && s.excerpt && (
          <p className={cn("leading-relaxed text-foreground/80", lead ? "line-clamp-3 text-base" : "line-clamp-2 text-sm")}>{s.excerpt}</p>
        )}
        <div className="mt-auto flex min-w-0 items-center gap-2 pt-2 text-xs text-muted-foreground">
          <Avatar className="h-6 w-6 shrink-0">
            {s.author?.avatar_url && <AvatarImage src={s.author.avatar_url} alt="" />}
            <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">{author.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <span className="min-w-0 truncate font-medium text-foreground/80">{author}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex shrink-0 items-center gap-1">
            <Clock className="h-3 w-3" aria-hidden="true" /> {s.read_time_min ?? 1} min
          </span>
          {!!s.likes_count && (
            <span className="inline-flex shrink-0 items-center gap-1">
              <Heart className="h-3 w-3" aria-hidden="true" /> {s.likes_count}
            </span>
          )}
        </div>
      </div>
    </article>
  );
};

export default StoryCard;
