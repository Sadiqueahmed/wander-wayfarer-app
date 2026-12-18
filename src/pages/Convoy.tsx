/**
 * /convoys/:id (Ride to the festival, step 2): one convoy's plan. When and
 * where to meet, the route (a snapshot of the creator's saved trip, handed off
 * to Google Maps), the night stop, vehicles and seats, who's going, and the
 * convoy's own chat (R3.2: everyone going is in it), plus the organiser's
 * WhatsApp group link if they added one. On the day (step 3), the
 * "Ride day" card starts the convoy's Ride Together ride and lets going riders
 * join it with one tap. After the ride (step 4), "From the ride" holds the
 * riders' photos and stories; it moves to the top once the ride is on.
 */
import { lazy, Suspense, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Bike,
  CalendarDays,
  Check,
  ExternalLink,
  Flag,
  Gauge,
  MapPin,
  MessageCircle,
  Moon,
  Navigation,
  Pencil,
  Route as RouteIcon,
  Share2,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, MapPanel, PageHeader } from "@/components/design";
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
import ClubEventDialog from "@/components/community/ClubEventDialog";
import ConvoyRideCard from "@/components/community/ConvoyRideCard";
import ConvoyFromTheRide from "@/components/community/ConvoyFromTheRide";
import MomentRing from "@/components/community/moments/MomentRing";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import {
  convoyExtras,
  useConvoy,
  useConvoyChat,
  useConvoyLink,
  useDeleteConvoy,
  useSaveConvoy,
  useSetConvoyRsvp,
  type ConvoyDetail,
} from "@/hooks/useConvoys";
import { publicOrigin } from "@/lib/native/platform";
import {
  countRsvps,
  eventDraftToRow,
  eventToDraft,
  eventWhen,
  isEventFull,
  isEventOver,
  PACES,
  paceLabel,
  rsvpSummary,
  type EventDraft,
  type RsvpStatus,
} from "@/lib/community/clubs";
import {
  convoyGoal,
  isConvoyRider,
  meetingDirectionsHref,
  readConvoyRoute,
  rideShareWindow,
  routeDirectionsHref,
  routeFacts,
  vehiclesLabel,
} from "@/lib/community/convoys";

const PlaceMap = lazy(() => import("@/components/place/PlaceMap"));

const ConvoyPage = () => {
  const { id } = useParams<{ id: string }>();
  const { data: convoy, isLoading, isError } = useConvoy(id);

  let content: React.ReactNode;
  if (isLoading) {
    content = (
      <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12" aria-busy="true" aria-label="Loading convoy">
        <Skeleton className="mb-3 h-4 w-40" />
        <Skeleton className="mb-6 h-10 w-2/3" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  } else if (!convoy) {
    content = (
      <div className="mx-auto max-w-xl px-4 py-16">
        <SEO title="Convoy not found — Ridgeloom" description="We couldn't find that convoy." />
        <h1 className="sr-only">Convoy not found</h1>
        <EmptyState
          icon={Flag}
          title={isError ? "We couldn't load this convoy" : "We couldn't find that convoy"}
          description={
            isError
              ? "Check your connection and try again."
              : "It may have been cancelled, or it belongs to a private club you're not in."
          }
          action={{ label: "Festival calendar", to: "/festivals" }}
        />
      </div>
    );
  } else {
    content = <ConvoyView convoy={convoy} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">{content}</div>
      <Footer />
    </div>
  );
};

function ConvoyView({ convoy: c }: { convoy: ConvoyDetail }) {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const userId = user?.id ?? null;
  const link = useConvoyLink(c.id, userId);
  const chat = useConvoyChat(c.id, userId);
  const queryClient = useQueryClient();
  const setRsvp = useSetConvoyRsvp();
  const save = useSaveConvoy();
  const remove = useDeleteConvoy();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const route = readConvoyRoute(c.route);
  const over = isEventOver(c);
  const counts = countRsvps(c.rsvps);
  const full = isEventFull(counts, c.max_attendees);
  const mine = (c.rsvps.find((r) => r.user_id === userId)?.status ?? null) as RsvpStatus | null;
  const canManage = !!userId && (c.creator_id === userId || (!c.community_id && isAdmin));
  const going = c.rsvps.filter((r) => r.status === "going");
  const rider = isConvoyRider(c, userId, canManage);
  // Once the ride is on (or over), what riders shared matters more than the plan.
  const rideFirst = rideShareWindow(c) !== "early";
  const fromTheRide = <ConvoyFromTheRide convoy={c} userId={userId} rider={rider} />;
  const pin = c.meeting_lat != null && c.meeting_lng != null ? { lat: c.meeting_lat, lng: c.meeting_lng } : null;
  const canonical = `${publicOrigin()}/convoys/${c.id}`;
  const signIn = () => navigate(`/auth?redirect=${encodeURIComponent(location.pathname)}`);
  const fail = (e: Error) => toast.error(e.message);
  // The inbox may not have this chat yet (you just said Going), so refresh it on the way.
  const openChat = (chatId: string) => {
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
    navigate(`/messages?chat=${chatId}`);
  };

  const choose = (next: RsvpStatus) => {
    if (!userId) return signIn();
    const to = mine === next ? null : next;
    setRsvp.mutate(
      { convoy: c, userId, current: mine, next: to },
      { onSuccess: () => to && toast.success(to === "going" ? "You're going" : "Marked as interested"), onError: fail },
    );
  };

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: c.title, text: `${c.title}, ${eventWhen(c)}`, url: canonical });
      else {
        await navigator.clipboard.writeText(canonical);
        toast.success("Link copied.");
      }
    } catch {
      // Share sheet closed.
    }
  };

  const onSave = (draft: EventDraft) =>
    save.mutate(
      {
        convoyId: c.id,
        fields: eventDraftToRow(draft),
        extras: convoyExtras(draft, { route: c.route, whatsapp: link.data }),
      },
      {
        onSuccess: () => {
          toast.success("Convoy saved. Riders who are going have been told what changed.");
          setEditing(false);
        },
        onError: fail,
      },
    );

  const facts: [typeof CalendarDays, string, React.ReactNode][] = [
    [CalendarDays, c.end_date ? "Departure and return" : "Departure", eventWhen(c)],
  ];
  if (c.location || pin)
    facts.push([
      MapPin,
      "Meeting point",
      <>
        {c.location ?? "Pinned on the map"}
        {pin && (
          <a
            href={meetingDirectionsHref(pin.lat, pin.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="-my-3 ml-2 inline-flex items-center gap-1 py-3 text-sm font-medium text-primary hover:underline"
          >
            Directions <ExternalLink className="h-3 w-3" aria-hidden="true" />
            <span className="sr-only">(opens Google Maps)</span>
          </a>
        )}
      </>,
    ]);
  if (c.night_stop) facts.push([Moon, "Night stop", c.night_stop]);
  const vehicles = vehiclesLabel(c.vehicles ?? []);
  if (vehicles) facts.push([Bike, "Who can come", vehicles]);
  if (c.pillion_seats != null) facts.push([Users, "Pillion seats free", String(c.pillion_seats)]);
  const pace = paceLabel(c.pace);
  if (pace) facts.push([Gauge, "Pace", <>{pace}<span className="text-muted-foreground"> · {PACES.find((p) => p.value === c.pace)?.hint}</span></>]);
  facts.push([Users, "Riders", rsvpSummary(counts, c.max_attendees)]);
  // A festival convoy goes back to the festival's convoys, a cafe ride to the cafe's rides.
  const goal = convoyGoal(c);
  const goalBack = goal ? `${goal.to}#${goal.kind === "cafe" ? "rides" : "convoys"}` : "/community?tab=rides";
  const kindLabel = goal?.kind === "cafe" ? "Cafe ride" : "Convoy";

  return (
    <>
      <SEO
        title={`${c.title}${goal ? `: ${kindLabel.toLowerCase()} to ${goal.name}` : ""} — Ridgeloom`}
        description={`${eventWhen(c)}${c.location ? ` from ${c.location}` : ""}. ${c.description ?? "A convoy on Ridgeloom."}`.slice(0, 300)}
        canonical={canonical}
      />

      <PageHeader
        back={goal ? { to: goalBack, label: goal.name } : { to: goalBack, label: "Rides" }}
        eyebrow={
          <>
            {kindLabel}
            {goal ? ` · to ${goal.name}` : ""}
            {over && " · Over"}
          </>
        }
        title={c.title}
        description={
          c.club ? (
            <>
              With{" "}
              <Link to={`/community/${c.club.id}`} className="font-medium text-foreground hover:underline">
                {c.club.name}
              </Link>
              {c.creator?.full_name && <> · started by {c.creator.full_name}</>}
            </>
          ) : (
            <>Open to all riders{c.creator?.full_name && <> · started by {c.creator.full_name}</>}</>
          )
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!over && (
              <>
                <Button
                  variant={mine === "going" ? "default" : "outline"}
                  aria-pressed={mine === "going"}
                  disabled={setRsvp.isPending || (full && mine !== "going")}
                  onClick={() => choose("going")}
                  className="gap-1.5"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {full && mine !== "going" ? "Full" : "Going"}
                </Button>
                <Button
                  variant={mine === "interested" ? "secondary" : "outline"}
                  aria-pressed={mine === "interested"}
                  disabled={setRsvp.isPending}
                  onClick={() => choose("interested")}
                  className="gap-1.5"
                >
                  <Star className="h-4 w-4" aria-hidden="true" />
                  Interested
                </Button>
              </>
            )}
            {chat.data?.id && (
              <Button variant="outline" onClick={() => openChat(chat.data!.id!)} className="gap-1.5">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Chat
              </Button>
            )}
            <Button variant="outline" size="icon" onClick={share} aria-label={`Share ${c.title}`}>
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </Button>
            <ModerationMenu targetType="event" targetId={c.id} ownerId={c.creator_id} ownerName={c.creator?.full_name} />
          </div>
        }
      />

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 pb-16 pt-2 sm:px-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-8 lg:col-span-3">
          {/* First on phones too: on the day, a rider opening the notification lands on it. */}
          {userId && (
            <ConvoyRideCard
              convoy={c}
              userId={userId}
              canManage={canManage}
              going={mine === "going"}
              hasRoute={!!route}
              othersGoing={going.filter((r) => r.user_id !== userId).length}
            />
          )}
          {rideFirst && fromTheRide}
          <section aria-labelledby="plan-title" className="rounded-2xl border border-border bg-card p-5">
            <h2 id="plan-title" className="mb-3 font-display text-2xl text-foreground">
              The plan
            </h2>
            <dl className="divide-y divide-border">
              {facts.map(([Icon, label, value]) => (
                <div key={label} className="flex gap-3 py-2.5">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</dt>
                    <dd className="mt-0.5 break-words text-base text-foreground">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
            {c.description && (
              <p className="mt-4 whitespace-pre-line break-words border-t border-border pt-4 text-base leading-relaxed text-foreground/90">
                {c.description}
              </p>
            )}
          </section>

          {route && (
            <section aria-labelledby="route-title" className="rounded-2xl border border-border bg-card p-5">
              <h2 id="route-title" className="mb-1 flex items-center gap-2 font-display text-2xl text-foreground">
                <RouteIcon className="h-5 w-5 text-primary" aria-hidden="true" />
                Route
              </h2>
              <p className="text-base text-foreground">
                {route.from} → {route.to}
              </p>
              <p className="text-sm text-muted-foreground">
                {[routeFacts(route), route.summary].filter(Boolean).join(" · ")}
              </p>
              {route.stops.length > 0 && (
                <ol className="mt-4 space-y-2 border-l-2 border-primary/30 pl-4">
                  {route.stops.map((s, i) => (
                    <li key={`${s.name}-${i}`} className="text-sm text-foreground">
                      {s.name}
                    </li>
                  ))}
                </ol>
              )}
              <Button asChild variant="outline" className="mt-4 gap-1.5">
                <a href={routeDirectionsHref(route)} target="_blank" rel="noopener noreferrer">
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  Open the route in Google Maps
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </Button>
            </section>
          )}

          <section aria-labelledby="riders-title">
            <h2 id="riders-title" className="mb-3 font-display text-2xl text-foreground">
              Who's going
            </h2>
            {going.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nobody yet.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {going.map((r) => (
                  <RiderChip key={r.user_id} userId={r.user_id} name={r.profile?.full_name ?? null} avatar={r.profile?.avatar_url ?? null} />
                ))}
              </ul>
            )}
            {counts.interested > 0 && <p className="mt-2 text-sm text-muted-foreground">{counts.interested} interested</p>}
          </section>

          {!rideFirst && fromTheRide}
        </div>

        <aside className="space-y-6 lg:col-span-2" aria-label="Meeting point and group chat">
          {pin && (
            <MapPanel title="Meeting point" heightClassName="h-56">
              <Suspense fallback={<Skeleton className="h-full w-full" />}>
                <PlaceMap name={c.location ?? "Meeting point"} lngLat={[pin.lng, pin.lat]} zoom={14} />
              </Suspense>
            </MapPanel>
          )}

          <ConvoyChatCard
            ready={!!chat.data?.ready}
            chatId={chat.data?.id ?? null}
            whatsapp={link.data ?? null}
            going={mine === "going"}
            canManage={canManage}
            over={over}
            onOpenChat={openChat}
          />

          {canManage && (
            <div className="flex gap-2">
              {!over && (
                <Button variant="outline" onClick={() => setEditing(true)} disabled={link.isLoading} className="flex-1 gap-1.5">
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Edit the plan
                </Button>
              )}
              <Button variant="ghost" onClick={() => setDeleting(true)} className="gap-1.5 text-destructive hover:text-destructive">
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Cancel convoy
              </Button>
            </div>
          )}
        </aside>
      </div>

      <ClubEventDialog
        open={editing}
        onOpenChange={setEditing}
        saving={save.isPending}
        onSubmit={onSave}
        initial={eventToDraft(c, link.data ?? "")}
        fixedFestival={c.festival ? { id: c.festival.id, name: c.festival.name } : undefined}
        fixedCafe={c.cafe ? { id: c.cafe.id, name: c.cafe.name } : undefined}
      />

      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this convoy?</AlertDialogTitle>
            <AlertDialogDescription>
              {c.title} and everyone's RSVPs will be removed. Riders who are going will be told it's cancelled.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() =>
                remove.mutate(c, {
                  onSuccess: () => {
                    toast.success("Convoy cancelled");
                    navigate(goalBack, { replace: true });
                  },
                  onError: fail,
                })
              }
            >
              Cancel convoy
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/**
 * The convoy's chat (R3.2): everyone going is in the in-app chat; the
 * organiser's WhatsApp group, if they added one, stays as a second way in.
 * Until the convoy chats migration is applied (`ready` false), only the
 * WhatsApp link shows, as before.
 */
function ConvoyChatCard({
  ready,
  chatId,
  whatsapp,
  going,
  canManage,
  over,
  onOpenChat,
}: {
  ready: boolean;
  chatId: string | null;
  whatsapp: string | null;
  going: boolean;
  canManage: boolean;
  over: boolean;
  onOpenChat: (id: string) => void;
}) {
  const whatsappButton = whatsapp && (
    <Button asChild variant={chatId ? "outline" : "default"} className="w-full gap-1.5">
      <a href={whatsapp} target="_blank" rel="noopener noreferrer">
        Open the WhatsApp group
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="sr-only">(opens WhatsApp)</span>
      </a>
    </Button>
  );

  let body: React.ReactNode;
  if (ready && chatId) {
    body = (
      <>
        <p className="mb-3 text-sm text-muted-foreground">
          Everyone going is in it: plans, last-minute changes and where everyone is.
        </p>
        <div className="space-y-2">
          <Button className="w-full gap-1.5" onClick={() => onOpenChat(chatId)}>
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Open the convoy chat
          </Button>
          {whatsappButton}
        </div>
      </>
    );
  } else if (whatsapp) {
    body = (
      <>
        <p className="mb-3 text-sm text-muted-foreground">Plans, last-minute changes and where everyone is.</p>
        {whatsappButton}
      </>
    );
  } else if (ready) {
    // Only riders who are going can see the chat, so there's nothing to open yet.
    body = (
      <p className="text-sm text-muted-foreground">
        {over ? "This convoy is over." : "Say you're going to join the convoy chat with everyone else who's going."}
      </p>
    );
  } else if (canManage) {
    body = (
      <p className="text-sm text-muted-foreground">
        No group link yet. Add one from Edit; only riders who are going will see it.
      </p>
    );
  } else {
    body = (
      <p className="text-sm text-muted-foreground">
        {going
          ? "The organiser hasn't added a group link yet."
          : "Say you're going to see the group chat link, if the organiser added one."}
      </p>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {ready ? "Convoy chat" : "Group chat"}
      </h2>
      {body}
    </div>
  );
}

/** A going rider: their face (ringed while they have a live moment, which plays on tap) and their name, linking to their profile. */
function RiderChip({ userId, name, avatar }: { userId: string; name: string | null; avatar: string | null }) {
  const label = name ?? "Rider";
  const face = avatar ? (
    <img src={avatar} alt="" className="h-7 w-7 rounded-full object-cover" />
  ) : (
    <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary" aria-hidden="true">
      {label.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
  return (
    <li className="inline-flex items-center gap-1 rounded-full border border-border bg-card py-0.5 pl-0.5 pr-1 text-sm hover:border-foreground/30">
      <MomentRing userId={userId} name={label}>
        {face}
      </MomentRing>
      <Link to={`/user/${userId}`} className="rounded-full px-1.5 py-1 hover:underline">
        {label}
      </Link>
    </li>
  );
}

export default ConvoyPage;
