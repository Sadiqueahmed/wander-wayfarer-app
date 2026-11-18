/**
 * Community → Explorer Match (P6.4). Post a travel window (states + dates) and
 * see people heading the same way at the same time. Opt-in: no window, no
 * matches, and nobody sees you. Blocked and suspended people never show.
 */
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Bike, CalendarDays, CheckCircle2, Clock, MapPin, MessageSquare, Pencil, Plus, Sparkles, Trash2, UserCheck, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
import { EmptyState } from "@/components/design";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import TravelWindowDialog from "@/components/community/TravelWindowDialog";
import { useAuth } from "@/hooks/useAuth";
import {
  useDeleteWindow,
  useMatchMe,
  useMatches,
  useMyWindows,
  useSaveWindow,
  useSayHi,
  type ExplorerMatch as Match,
} from "@/hooks/useExplorerMatch";
import {
  MAX_UPCOMING_WINDOWS,
  formatRange,
  joinStates,
  matchReasons,
  modeLabel,
  sayHiMessage,
  toDraft,
  windowErrorMessage,
  type TravelWindow,
  type WindowDraft,
} from "@/lib/community/match";

function WindowCard({ w, onEdit, onDelete }: { w: TravelWindow; onEdit: () => void; onDelete: () => void }) {
  return (
    <li className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
        <MapPin className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-foreground">{joinStates(w.states)}</p>
        <p className="text-sm text-muted-foreground">
          {formatRange(w.start_date, w.end_date)} · {modeLabel(w.travel_mode)}
        </p>
        {w.note && <p className="mt-1 break-words text-sm text-foreground/80">{w.note}</p>}
      </div>
      <div className="flex shrink-0 gap-1">
        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={onEdit} aria-label={`Edit ${joinStates(w.states)} window`}>
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 w-8 p-0 text-destructive hover:text-destructive"
          onClick={onDelete}
          aria-label={`Remove ${joinStates(w.states)} window`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </li>
  );
}

function MatchCard({ m, myMode }: { m: Match; myMode?: string }) {
  const navigate = useNavigate();
  const sayHi = useSayHi();
  const [sent, setSent] = useState(false);
  const name = m.full_name?.trim() || "Traveller";
  const reasons = matchReasons(m, myMode);
  const status = sent ? "sent" : m.friendship;

  const hi = () =>
    sayHi.mutate(
      { userId: m.user_id, message: sayHiMessage(m) },
      {
        onSuccess: () => {
          setSent(true);
          toast.success(`Friend request sent to ${name}. Once they accept, you can message.`);
        },
        onError: (err) =>
          toast.error(
            (err as { code?: string })?.code === "23505"
              ? "You've already sent a request."
              : (err as { code?: string })?.code === "42501"
                ? "You can't send this person a request."
                : "Couldn't send. Please try again.",
          ),
      },
    );

  return (
    <li className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Link to={`/user/${m.user_id}`} className="shrink-0">
          <Avatar className="h-12 w-12">
            {m.avatar_url && <AvatarImage src={m.avatar_url} alt="" />}
            <AvatarFallback className="bg-primary/10 font-semibold text-primary">{name.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5">
            <Link to={`/user/${m.user_id}`} className="font-semibold text-foreground hover:underline">
              {name}
            </Link>
            {m.is_verified && <CheckCircle2 className="h-4 w-4 text-accent" aria-label="Verified" />}
          </p>
          <p className="text-sm text-muted-foreground">
            {joinStates(m.states)} · {formatRange(m.start_date, m.end_date)} · {modeLabel(m.travel_mode)}
          </p>
          {m.location && <p className="text-xs text-muted-foreground">From {m.location}</p>}
        </div>
        <ModerationMenu targetType="user" targetId={m.user_id} ownerId={m.user_id} ownerName={name} label={`More options for ${name}`} />
      </div>

      {m.note && <p className="mt-3 break-words rounded-lg bg-muted/60 px-3 py-2 text-sm text-foreground/85">"{m.note}"</p>}

      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Why you match">
        {reasons.map((r) => (
          <li key={r} className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            {r}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
        {status === "friends" ? (
          <Button size="sm" className="gap-1.5" onClick={() => navigate(`/messages?with=${m.user_id}`)}>
            <MessageSquare className="h-4 w-4" /> Message
          </Button>
        ) : status === "sent" ? (
          <Button size="sm" variant="outline" className="gap-1.5" disabled>
            <Clock className="h-4 w-4" /> Request sent
          </Button>
        ) : status === "received" ? (
          <Button size="sm" className="gap-1.5" asChild>
            <Link to="/me?tab=friends">
              <UserCheck className="h-4 w-4" /> They want to connect
            </Link>
          </Button>
        ) : (
          <Button size="sm" className="gap-1.5" onClick={hi} disabled={sayHi.isPending}>
            <Users className="h-4 w-4" /> Say hi
          </Button>
        )}
        <Button size="sm" variant="ghost" asChild>
          <Link to={`/user/${m.user_id}`}>View profile</Link>
        </Button>
      </div>
    </li>
  );
}

/** `bare`: no title or intro, for the "Riders on your route" sheet, which has its own. */
const ExplorerMatch = ({ bare = false }: { bare?: boolean }) => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const windows = useMyWindows();
  const me = useMatchMe();
  const hasWindow = (windows.data?.length ?? 0) > 0;
  const matches = useMatches(hasWindow);
  const save = useSaveWindow();
  const del = useDeleteWindow();
  const [dialog, setDialog] = useState<{ id?: string; initial?: WindowDraft } | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<TravelWindow | null>(null);

  const signIn = () => navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);

  const intro = bare ? null : (
    <div className="space-y-1">
      <h2 className="font-display text-2xl text-foreground">Find people heading your way</h2>
      <p className="max-w-2xl text-sm text-muted-foreground">
        Say where in the Northeast you'll be and when. We'll show riders and travellers in the same states on overlapping
        dates. Only they can see your window, and only while yours is up.
      </p>
    </div>
  );

  if (loading) return <Skeleton className="h-48 w-full rounded-2xl" />;

  if (!user) {
    return (
      <div className="space-y-6">
        {intro}
        <EmptyState
          icon={Sparkles}
          title="Sign in to find travel buddies"
          description="Post your dates and states, and see who else is riding the same roads at the same time."
          action={{ label: "Sign in", onClick: signIn }}
        />
      </div>
    );
  }

  const myWindows = windows.data ?? [];
  const myMode = myWindows.length === 1 ? myWindows[0].travel_mode : undefined;
  const canAdd = myWindows.length < MAX_UPCOMING_WINDOWS;

  const onSubmit = (draft: WindowDraft) => {
    setServerError(null);
    save.mutate(
      { id: dialog?.id, draft },
      {
        onSuccess: () => {
          setDialog(null);
          toast.success(dialog?.id ? "Travel window updated." : "You're on Explorer Match.");
        },
        onError: (err) => setServerError(windowErrorMessage(err)),
      },
    );
  };

  return (
    <div className="space-y-8">
      {intro}

      <section className="space-y-3" aria-labelledby="my-windows">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="my-windows" className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Your travel windows
          </h3>
          {hasWindow && canAdd && (
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setDialog({})}>
              <Plus className="h-4 w-4" /> Add another
            </Button>
          )}
        </div>
        {windows.isLoading ? (
          <Skeleton className="h-20 w-full rounded-xl" />
        ) : windows.isError ? (
          <p className="text-sm text-destructive">Couldn't load your travel windows.</p>
        ) : !hasWindow ? (
          <EmptyState
            icon={CalendarDays}
            title="Where are you heading next?"
            description="Add your states and dates to see who'll be there too. Nobody sees you until you do."
            action={{ label: "Add a travel window", onClick: () => setDialog({}) }}
          />
        ) : (
          <ul className="space-y-2">
            {myWindows.map((w) => (
              <WindowCard key={w.id} w={w} onEdit={() => setDialog({ id: w.id, initial: toDraft(w) })} onDelete={() => setRemoving(w)} />
            ))}
          </ul>
        )}
        {hasWindow && me.data && me.data.interests.length === 0 && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              <Link to="/me?tab=interests" className="underline">
                Add your interests
              </Link>{" "}
              to see who you have the most in common with first.
            </span>
          </p>
        )}
      </section>

      {hasWindow && (
        <section className="space-y-3" aria-labelledby="matches">
          <h3 id="matches" className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {matches.data?.length ? `${matches.data.length} ${matches.data.length === 1 ? "match" : "matches"}` : "Matches"}
          </h3>
          {matches.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-40 w-full rounded-2xl" />
              <Skeleton className="h-40 w-full rounded-2xl" />
            </div>
          ) : matches.isError ? (
            <p className="text-sm text-destructive">Couldn't load matches. Please try again.</p>
          ) : !matches.data?.length ? (
            <EmptyState
              icon={Bike}
              title="No one on your dates yet"
              description="Explorer Match is new, so it's quiet for now. Keep your window up: when someone posts the same states and dates, they'll show here. Wider dates or another state help too."
            />
          ) : (
            <ul className="space-y-3">
              {matches.data.map((m) => (
                <MatchCard key={m.user_id} m={m} myMode={myMode} />
              ))}
            </ul>
          )}
        </section>
      )}

      <TravelWindowDialog
        open={!!dialog}
        onOpenChange={(o) => {
          if (!o) {
            setDialog(null);
            setServerError(null);
          }
        }}
        initial={dialog?.initial}
        trips={me.data?.trips}
        saving={save.isPending}
        serverError={serverError}
        onSubmit={onSubmit}
      />

      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this travel window?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing && `${joinStates(removing.states)}, ${formatRange(removing.start_date, removing.end_date)}. `}
              People stop seeing it right away.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                removing &&
                del.mutate(removing.id, {
                  onSuccess: () => toast.success("Travel window removed."),
                  onError: () => toast.error("Couldn't remove it. Please try again."),
                })
              }
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ExplorerMatch;
