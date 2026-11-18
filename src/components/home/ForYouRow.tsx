import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { EyeOff, Route } from "lucide-react";
import { PlaceCard, ScrollItem, ScrollRow, Section } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import { placeImage } from "@/data/placePhotos";
import { useForYou } from "@/hooks/useForYou";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import { placePath, placeTypeLabel, MONTH_NAMES } from "@/lib/places";
import { planLink } from "@/lib/planner/prefill";
import type { Suggestion } from "@/lib/suggest";

const planHere = (p: ExplorePlace) => planLink({ to: p.name, lat: p.lngLat?.[1], lng: p.lngLat?.[0] });

const NotInterested = ({ name, onClick }: { name: string; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={`Not interested in ${name}`}
    className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
  >
    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
    Not interested
  </button>
);

/**
 * "For you" on Home: a row of places, each with the reason it's there.
 * Signed out (or with no trips yet) it's "Good in {Month}". Renders `fallback`
 * when there's nothing to suggest, so the page never shows an empty band.
 */
export const ForYouRow = ({ fallback = null, tone }: { fallback?: ReactNode; tone?: "default" | "muted" }) => {
  const { suggestions, isLoading, personal, month, dismiss, opened } = useForYou();

  if (isLoading) {
    return (
      <Section tone={tone} compactHeader title="For you">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/3] rounded-2xl" />
          ))}
        </div>
      </Section>
    );
  }
  if (suggestions.length < 3) return <>{fallback}</>;

  return (
    <Section
      id="for-you"
      tone={tone}
      eyebrow={personal ? "For you" : "This month"}
      title={personal ? "Places you might like next" : `Good in ${MONTH_NAMES[month]}`}
      description={
        personal
          ? "Picked from your trips: the same kind of place, places nearby, and what's good this month."
          : "Places at their best right now, across the eight states."
      }
      link={{ to: "/explore", label: "See all places" }}
      compactHeader
    >
      <ScrollRow label="Suggested places" className="sm:grid-cols-2 lg:grid-cols-3">
        {suggestions.map((s) => (
          <ScrollItem key={s.place.id}>
            <SuggestionCard s={s} onOpen={() => opened(s)} onDismiss={() => dismiss(s)} />
          </ScrollItem>
        ))}
      </ScrollRow>
    </Section>
  );
};

const SuggestionCard = ({ s, onOpen, onDismiss }: { s: Suggestion<ExplorePlace>; onOpen: () => void; onDismiss: () => void }) => {
  const p = s.place;
  return (
    // Clicks on the card's links (the name covers the card) count as "opened".
    <div className="flex" data-testid="for-you-card" onClickCapture={(e) => (e.target as HTMLElement).closest("a") && onOpen()}>
      <PlaceCard
        name={p.name}
        region={p.state ?? undefined}
        kind={placeTypeLabel(p.category)}
        image={placeImage(p)}
        trust={p.verification === "community" ? "community" : undefined}
        tags={[s.reason]}
        to={placePath(p)}
        actions={
          <>
            <Link
              to={planHere(p)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Route className="h-3.5 w-3.5" aria-hidden="true" />
              Plan a trip here
            </Link>
            <NotInterested name={p.name} onClick={onDismiss} />
          </>
        }
      />
    </div>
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
    <div className="mt-5 text-left" data-testid="for-you-picks">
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
                    className="inline-flex h-9 items-center rounded-md border border-input bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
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
