/**
 * Community → Clubs: biker clubs and travel groups from `communities` (P6.1),
 * with search, kind filters and "Start a club" (P6.2).
 */
import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Lock, Plus, Users } from "lucide-react";
import { useClubs } from "@/hooks/useClubs";
import { useCreateClub } from "@/hooks/useClub";
import { useAuth } from "@/hooks/useAuth";
import { CardMedia, EmptyState, FilterBar } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import ClubFormDialog from "@/components/community/ClubFormDialog";
import { clubMeta, memberLabel } from "@/lib/community/tabs";
import { CLUB_KINDS, clubDraftToRow, countByKind, filterClubs, type ClubDraft } from "@/lib/community/clubs";

const CommunityClubs = () => {
  const { data: clubs = [], isLoading, isError } = useClubs();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const create = useCreateClub();
  const [kind, setKind] = useState("all");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const counts = useMemo(() => countByKind(clubs), [clubs]);
  const shown = useMemo(() => filterClubs(clubs, kind, query), [clubs, kind, query]);
  // Only kinds that have clubs, so the chips never lead to an empty list.
  const options = useMemo(
    () => [
      { value: "all", label: "All", count: counts.all },
      ...CLUB_KINDS.filter((k) => counts[k.value]).map((k) => ({ value: k.value, label: k.label, count: counts[k.value] })),
    ],
    [counts],
  );

  const startClub = () => {
    if (!user) return navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);
    setFormOpen(true);
  };

  const onCreate = (draft: ClubDraft) =>
    create.mutate(clubDraftToRow(draft), {
      onSuccess: (id) => {
        setFormOpen(false);
        toast.success("Your club is live. Plan its first event!");
        navigate(`/community/${id}`);
      },
      onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't start the club."),
    });

  const startButton = (
    <Button onClick={startClub} className="gap-1.5">
      <Plus className="h-4 w-4" aria-hidden="true" /> Start a club
    </Button>
  );

  let body: JSX.Element;
  if (isLoading) {
    body = (
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-56 rounded-2xl" />
        ))}
      </div>
    );
  } else if (isError) {
    body = <EmptyState icon={Users} title="Couldn't load clubs" description="Check your connection and try again." />;
  } else if (clubs.length === 0) {
    body = (
      <EmptyState
        icon={Users}
        title="No clubs here yet"
        description="Biker clubs and travel groups from across the Northeast will be listed here. Start the first one: plan rides, share road notes and meet people who travel like you."
        action={{ label: user ? "Start the first club" : "Sign in to start a club", onClick: startClub }}
      />
    );
  } else if (shown.length === 0) {
    body = (
      <EmptyState
        icon={Users}
        title="No clubs match"
        description="Try another word or kind, or start the club you're looking for."
        action={{ label: "Clear filters", onClick: () => { setKind("all"); setQuery(""); } }}
      />
    );
  } else {
    body = (
      <div className="grid gap-4 sm:grid-cols-2">
        {shown.map((club) => {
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
  }

  return (
    <div className="space-y-5">
      {clubs.length > 0 && (
        <FilterBar
          label="Filter clubs by kind"
          options={options}
          value={kind}
          onChange={setKind}
          search={{ value: query, onChange: setQuery, placeholder: "Search clubs or cities" }}
          trailing={startButton}
        />
      )}
      {body}
      <ClubFormDialog open={formOpen} onOpenChange={setFormOpen} saving={create.isPending} onSubmit={onCreate} />
    </div>
  );
};

export default CommunityClubs;
