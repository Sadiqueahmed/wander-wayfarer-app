/**
 * Community → Clubs (P6.1): biker clubs and interest groups from `communities`.
 * Browsing only for now; starting a club and club events come with P6.2.
 */
import { Link } from "react-router-dom";
import { Lock, Users } from "lucide-react";
import { useClubs } from "@/hooks/useClubs";
import { CardMedia, EmptyState } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import { clubMeta, memberLabel } from "@/lib/community/tabs";

const CommunityClubs = () => {
  const { data: clubs = [], isLoading, isError } = useClubs();

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-56 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (isError) {
    return <EmptyState icon={Users} title="Couldn't load clubs" description="Check your connection and try again." />;
  }

  if (clubs.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No clubs here yet"
        description="Biker clubs and travel groups from across the Northeast will be listed here. Starting your own club is coming soon."
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {clubs.map((club) => {
        const meta = clubMeta(club);
        return (
          <article
            key={club.id}
            className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-[var(--shadow-md)] focus-within:ring-2 focus-within:ring-ring"
          >
            <CardMedia
              aspect="wide"
              image={club.cover_image_url ? { src: club.cover_image_url, alt: "" } : null}
              fallbackIcon={Users}
              topRight={
                club.is_private ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-paper/90 px-2.5 py-1 text-[11px] font-medium text-espresso">
                    <Lock className="h-3 w-3" aria-hidden="true" /> Private
                  </span>
                ) : undefined
              }
            />
            <div className="flex flex-1 flex-col gap-2 p-4">
              <h3 className="font-display text-xl leading-snug text-foreground">
                <Link to={`/community/${club.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                  {club.name}
                </Link>
              </h3>
              {meta && <p className="text-sm text-muted-foreground">{meta}</p>}
              {club.description && (
                <p className="line-clamp-2 text-sm leading-relaxed text-foreground/80">{club.description}</p>
              )}
              <p className="mt-auto inline-flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {memberLabel(club.member_count)}
              </p>
            </div>
          </article>
        );
      })}
    </div>
  );
};

export default CommunityClubs;
