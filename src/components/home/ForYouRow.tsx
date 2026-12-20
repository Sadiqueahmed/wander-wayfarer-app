import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { CalendarDays, ChevronLeft, ChevronRight, EyeOff, MapPin, X, Compass } from "lucide-react";
import { PlaceCard, ScrollRow, Section } from "@/components/design";
import SaveButton from "@/components/design/SaveButton";
import PhotoCredit from "@/components/PhotoCredit";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { placeImage } from "@/data/placePhotos";
import { useForYou } from "@/hooks/useForYou";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import { placePath, placeTypeLabel, MONTH_NAMES } from "@/lib/places";
import type { Suggestion } from "@/lib/suggest";

const NotInterested = ({ name, onClick }: { name: string; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={`Not interested in ${name}`}
    className="inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs desk:h-9 font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
  >
    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
    Not interested
  </button>
);

const REASON_ICON = { similar: Compass, nearby: MapPin, season: CalendarDays } as const;

/**
 * "For you" on Home: one sideways row of tall photo cards, each with the
 * reason it's there written on the photo. Signed out (or with no trips yet)
 * it's "Good in {Month}". Renders `fallback` when there's too little to
 * suggest, so the page never shows a thin band.
 */
export const ForYouRow = ({ fallback = null, tone }: { fallback?: ReactNode; tone?: "default" | "muted" }) => {
  const { suggestions, anchorName, isLoading, personal, month, dismiss, undo, opened } = useForYou({ limit: 8 });
  const rowRef = useRef<HTMLUListElement>(null);
  const [leaving, setLeaving] = useState<string[]>([]);

  if (isLoading) {
    return (
      <Section tone={tone} compactHeader title="For you">
        <div className="flex gap-3 overflow-hidden sm:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/5] w-[min(15rem,70vw)] shrink-0 rounded-2xl sm:w-64" />
          ))}
        </div>
      </Section>
    );
  }
  if (suggestions.length < 3) return <>{fallback}</>;

  const fromTrip = suggestions.filter((s) => s.kind !== "season").length;
  const title = !personal
    ? `Good in ${MONTH_NAMES[month]}`
    : anchorName && fromTrip * 2 >= suggestions.length
      ? `Because you planned ${anchorName}`
      : "Picked for your next ride";

  const scrollBy = (dir: 1 | -1) => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 240), behavior: "smooth" });
  };

  const hide = (s: Suggestion<ExplorePlace>) => {
    setLeaving((l) => [...l, s.place.id]);
    // Let the card fade before it leaves the row.
    window.setTimeout(() => {
      dismiss(s);
      setLeaving((l) => l.filter((id) => id !== s.place.id));
      toast(`Hidden. We won't suggest ${s.place.name} again.`, {
        action: { label: "Undo", onClick: () => undo(s.place.id) },
      });
    }, 160);
  };

  const arrow = "hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted sm:inline-flex";

  return (
    <Section
      id="for-you"
      tone={tone}
      eyebrow={personal ? "For you" : "This month"}
      title={title}
      link={{ to: "/explore", label: "See all places" }}
      action={
        <div className="hidden items-center gap-2 sm:flex">
          <button type="button" className={arrow} onClick={() => scrollBy(-1)} aria-label="Previous places">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" className={arrow} onClick={() => scrollBy(1)} aria-label="More places">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      }
      compactHeader
    >
      <ScrollRow ref={rowRef} scroll="always" label="Suggested places">
        {suggestions.map((s) => (
          <li key={s.place.id} className="w-[min(15rem,70vw)] shrink-0 snap-start sm:w-64">
            <SuggestionCard s={s} leaving={leaving.includes(s.place.id)} onOpen={() => opened(s)} onDismiss={() => hide(s)} />
          </li>
        ))}
      </ScrollRow>
    </Section>
  );
};

/** Bookmark and ×: a matched pair of small dark-glass buttons, quiet on the photo. */
const glassBtn =
  "h-11 w-11 desk:h-8 desk:w-8 bg-espresso/45 text-white shadow-none backdrop-blur-sm hover:bg-espresso/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80";
const roundBtn = cn("flex items-center justify-center rounded-full transition-colors", glassBtn);

const SuggestionCard = ({
  s,
  leaving,
  onOpen,
  onDismiss,
}: {
  s: Suggestion<ExplorePlace>;
  leaving: boolean;
  onOpen: () => void;
  onDismiss: () => void;
}) => {
  const p = s.place;
  const image = placeImage(p);
  const Icon = REASON_ICON[s.kind];
  const to = placePath(p);
  return (
    <article
      data-testid="for-you-card"
      className={cn(
        "group relative aspect-[4/5] overflow-hidden rounded-2xl bg-espresso shadow-sm transition-all duration-150 focus-within:ring-2 focus-within:ring-ring hover:shadow-[var(--shadow-md)]",
        leaving && "scale-95 opacity-0",
      )}
    >
      {image && (
        <img
          src={image.src}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-espresso/95 via-espresso/30 to-espresso/10" aria-hidden="true" />
      {/* Keeps the photo credit readable on a bright sky. */}
      <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-espresso/55 to-transparent" aria-hidden="true" />
      {/* The whole card opens the place; the name below is the accessible link. */}
      <Link to={to} onClick={onOpen} className="absolute inset-0 z-[1]" aria-hidden="true" tabIndex={-1} />

      <div className="absolute inset-x-0 top-0 z-[2] flex items-start justify-between gap-2 p-2.5">
        <div className="min-w-0 pt-1">{image?.credit && <PhotoCredit photo={image.credit} light card className="max-w-[9rem] drop-shadow" />}</div>
        <div className="flex shrink-0 gap-1">
          <SaveButton kind="place" id={p.id} name={p.name} className={glassBtn} />
          <button
            type="button"
            onClick={onDismiss}
            aria-label={`Not interested in ${p.name}`}
            title="Not interested"
            className={cn(roundBtn, "desk:opacity-0 desk:group-hover:opacity-100 desk:focus-visible:opacity-100")}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] p-4 text-white">
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-white/85">
          <Icon className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
          <span className="truncate">{s.reason}</span>
        </p>
        <h3 className="line-clamp-2 font-display text-xl leading-tight">
          <Link to={to} onClick={onOpen} className="pointer-events-auto focus-visible:outline-none">
            {p.name}
          </Link>
        </h3>
        <p className="mt-1 truncate text-xs text-white/70">{[placeTypeLabel(p.category), p.state].filter(Boolean).join(" · ")}</p>
      </div>
    </article>
  );
};

/**
 * Three suggestions for the planner's empty state. Picking one sets it as the
 * destination, the same as choosing it in the search box.
 */
export const ForYouPicks = ({ onPick }: { onPick: (p: { name: string; lat: number; lng: number }) => void }) => {
  const { suggestions, dismiss, opened } = useForYou({ limit: 6 });
  const picks = suggestions.filter((s) => s.place.lngLat).slice(0, 3);
  if (picks.length === 0) return null;

  return (
    <div className="mt-4 text-left" data-testid="for-you-picks">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Or start with one of these</p>
      <ul className="space-y-2">
        {picks.map((s) => (
          <li key={s.place.id}>
            <PlaceCard
              layout="row"
              name={s.place.name}
              region={s.place.state ?? undefined}
              kind={placeTypeLabel(s.place.category)}
              image={placeImage(s.place)}
              tags={[s.reason]}
              actions={
                <>
                  <button
                    type="button"
                    onClick={() => {
                      opened(s);
                      const [lng, lat] = s.place.lngLat!;
                      onPick({ name: s.place.name, lat, lng });
                    }}
                    className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-md border border-input bg-background px-3 text-xs desk:h-9 font-semibold text-foreground transition-colors hover:bg-muted"
                  >
                    Go here
                  </button>
                  <NotInterested name={s.place.name} onClick={() => dismiss(s)} />
                </>
              }
            />
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ForYouRow;
