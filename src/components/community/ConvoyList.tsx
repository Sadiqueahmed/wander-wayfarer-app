/**
 * Convoy cards with Going / Interested, plus edit and delete for whoever
 * manages one (Ride to the festival, step 1). Used on a festival page, a cafe
 * page (cafe rides, R1.45f) and in Community → Rides & Trips.
 */
import { cn } from "@/lib/utils";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import ClubEventCard from "@/components/community/ClubEventCard";
import ClubEventDialog from "@/components/community/ClubEventDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { convoyExtras, useConvoyLink, useDeleteConvoy, useSaveConvoy, useSetConvoyRsvp, type Convoy } from "@/hooks/useConvoys";
import { eventDraftToRow, eventToDraft, paceLabel, type EventDraft } from "@/lib/community/clubs";
import { convoyGoal } from "@/lib/community/convoys";

interface Props {
  convoys: Convoy[];
  /** Name the festival or cafe on each card (off on its own page). */
  showFestival?: boolean;
  /** One column when the list sits in a half-width column. */
  columns?: 1 | 2;
}

const ConvoyList = ({ convoys, showFestival = false, columns = 2 }: Props) => {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const userId = user?.id ?? null;
  const setRsvp = useSetConvoyRsvp();
  const save = useSaveConvoy();
  const remove = useDeleteConvoy();
  const [editing, setEditing] = useState<Convoy | null>(null);
  const [deleting, setDeleting] = useState<Convoy | null>(null);
  // The group link isn't on the row; fetch it so Edit shows it.
  const editLink = useConvoyLink(editing?.id, userId);

  const signIn = () => navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);
  const fail = (e: Error) => toast.error(e.message);

  const context = (c: Convoy) => {
    const parts = [];
    const goal = convoyGoal(c);
    if (showFestival && goal) {
      parts.push(
        <span key="f">
          To{" "}
          <Link to={goal.to} className="font-medium text-primary hover:underline">
            {goal.name}
          </Link>
        </span>,
      );
    }
    parts.push(
      c.club ? (
        <span key="c">
          {showFestival ? "with " : "With "}
          <Link to={`/community/${c.club.id}`} className="font-medium text-foreground hover:underline">
            {c.club.name}
          </Link>
        </span>
      ) : (
        <span key="o">{showFestival ? "open to all riders" : "Open to all riders"}</span>
      ),
    );
    const pace = paceLabel(c.pace);
    if (pace) parts.push(<span key="p">{showFestival ? pace.toLowerCase() : pace}</span>);
    return parts.reduce<React.ReactNode[]>((acc, p, i) => (i ? [...acc, " · ", p] : [p]), []);
  };

  const onSave = (draft: EventDraft) =>
    editing &&
    save.mutate(
      {
        convoyId: editing.id,
        fields: eventDraftToRow(draft),
        extras: convoyExtras(draft, { route: editing.route, whatsapp: editLink.data }),
      },
      {
        onSuccess: () => {
          toast.success("Convoy saved");
          setEditing(null);
        },
        onError: fail,
      },
    );

  return (
    <>
      <ul className={cn("grid gap-4", columns === 2 && "md:grid-cols-2")}>
        {convoys.map((c) => (
          <li key={c.id} className="min-w-0">
            <ClubEventCard
              event={c}
              userId={userId}
              onSignIn={signIn}
              // Club convoys are also managed from the club page; here only their creator, or an admin for open ones.
              canManage={!!userId && (c.creator_id === userId || (!c.community_id && isAdmin))}
              busy={setRsvp.isPending && setRsvp.variables?.convoy.id === c.id}
              onRsvp={(current, next) => {
                if (!userId) return signIn();
                setRsvp.mutate(
                  { convoy: c, userId, current, next },
                  {
                    onSuccess: () => next && toast.success(next === "going" ? "You're going" : "Marked as interested"),
                    onError: fail,
                  },
                );
              }}
              onEdit={() => setEditing(c)}
              onDelete={() => setDeleting(c)}
              context={context(c)}
            />
          </li>
        ))}
      </ul>

      <ClubEventDialog
        open={!!editing && !editLink.isLoading}
        onOpenChange={(open) => !open && setEditing(null)}
        saving={save.isPending}
        onSubmit={onSave}
        initial={editing ? eventToDraft(editing, editLink.data ?? "") : undefined}
        fixedFestival={editing?.festival ? { id: editing.festival.id, name: editing.festival.name } : undefined}
        fixedCafe={editing?.cafe ? { id: editing.cafe.id, name: editing.cafe.name } : undefined}
      />

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this convoy?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.title} and everyone's RSVPs will be removed. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() =>
                deleting &&
                remove.mutate(deleting, {
                  onSuccess: () => toast.success("Convoy deleted"),
                  onError: fail,
                })
              }
            >
              Delete convoy
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default ConvoyList;
