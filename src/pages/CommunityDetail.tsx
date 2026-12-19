/**
 * /community/:id: one club (P6.2). Events with RSVPs, posts, members and
 * join requests, and the club's About. A private club shows its name and
 * summary to everyone; the rest is for members.
 */
import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { isUuid } from "@/lib/places";
import { festivalPath } from "@/lib/events/calendar";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarPlus, CheckCircle2, Clock, Crown, Lock, Pencil, Shield, Trash2, UserMinus, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, PageHeader } from "@/components/design";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import PostCard from "@/components/community/PostCard";
import PostComposer from "@/components/community/PostComposer";
import ClubFormDialog from "@/components/community/ClubFormDialog";
import ClubEventDialog from "@/components/community/ClubEventDialog";
import ClubEventCard from "@/components/community/ClubEventCard";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import {
  useClub,
  useClubEvents,
  useClubMembers,
  useDeleteClub,
  useDeleteClubEvent,
  useJoinClub,
  useMyMembership,
  useRemoveMembership,
  useSaveClubEvent,
  useSetRsvp,
  useUpdateClub,
  useUpdateMembership,
  type ClubEvent,
  type ClubMember,
} from "@/hooks/useClub";
import { convoyExtras, useConvoyLink } from "@/hooks/useConvoys";
import { savedPostIds, type CommunityPost } from "@/hooks/useCommunityPosts";
import { freshRoadFeedFilter } from "@/hooks/useRoadUpdates";
import {
  clubDraftToRow,
  clubKindLabel,
  eventDraftToRow,
  readClubTab,
  splitEvents,
  eventToDraft,
  type ClubDraft,
  type EventDraft,
  type RsvpStatus,
} from "@/lib/community/clubs";
import { memberLabel } from "@/lib/community/tabs";

type Confirm =
  | { kind: "leave"; membershipId: string }
  | { kind: "remove"; member: ClubMember }
  | { kind: "event"; event: ClubEvent }
  | { kind: "club" };

/** Posts in this club, shaped for PostCard. Key matches the feed so realtime patches it. */
function useClubPosts(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["community-posts", id],
    enabled: !!id && enabled,
    queryFn: async (): Promise<CommunityPost[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("community_posts")
        .select("*, post_images(id, image_url, display_order), post_likes(user_id), post_comments(id)")
        .eq("community_id", id!)
        .or(await freshRoadFeedFilter())
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      const userIds = [...new Set((data ?? []).map((p) => p.user_id))];
      const { data: profiles } = userIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", userIds)
        : { data: [] };
      const byId = new Map((profiles ?? []).map((p) => [p.user_id, p]));
      const saved = user ? await savedPostIds(user.id, (data ?? []).map((p) => p.id)) : new Set<string>();
      return (data ?? []).map((post) => ({
        ...post,
        tags: post.tags || [],
        profiles: byId.get(post.user_id) || null,
        images: post.post_images || [],
        likes_count: post.post_likes?.length || 0,
        comments_count: post.post_comments?.length || 0,
        user_has_liked: user ? post.post_likes?.some((l) => l.user_id === user.id) : false,
        user_has_bookmarked: saved.has(post.id),
      })) as unknown as CommunityPost[];
    },
  });
}

const initials = (name: string | null | undefined) =>
  (name || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

const CommunityDetail = () => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const tab = readClubTab(params.get("tab"));
  const setTab = (next: string) => {
    const q = new URLSearchParams(params);
    if (next === "events") q.delete("tab");
    else q.set("tab", next);
    setParams(q, { replace: true });
  };
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // A wrong link (/community/whatever) isn't a club id: say "Club not found" at once
  // instead of sending it to the database and waiting on retries (R1.61d).
  const clubId = isUuid(id) ? id : undefined;
  const { data: club, isLoading, isError } = useClub(clubId);
  const { data: membership } = useMyMembership(clubId, userId ?? undefined);

  const isMember = membership?.status === "approved";
  const isPending = membership?.status === "pending";
  const isAdmin = isMember && membership?.role === "admin";
  const isFounder = !!club && club.creator_id === userId;
  const canSee = !!club && (!club.is_private || isMember);

  const { data: members = [] } = useClubMembers(id, canSee || isAdmin);
  const { data: events = [], isLoading: eventsLoading } = useClubEvents(id, canSee);
  const { data: posts = [], isLoading: postsLoading } = useClubPosts(id, canSee);

  const join = useJoinClub(id);
  const removeMembership = useRemoveMembership(id);
  const updateMembership = useUpdateMembership(id);
  const updateClub = useUpdateClub(id);
  const deleteClub = useDeleteClub(id);
  const saveEvent = useSaveClubEvent(id);
  const deleteEvent = useDeleteClubEvent(id);
  const setRsvp = useSetRsvp(id);

  const [editOpen, setEditOpen] = useState(false);
  const [eventDialog, setEventDialog] = useState<{ open: boolean; event?: ClubEvent }>({ open: false });
  // A convoy's group link isn't on the row; fetch it so Edit shows it.
  const editLink = useConvoyLink(
    eventDialog.open && eventDialog.event?.event_type === "convoy" ? eventDialog.event.id : undefined,
    userId,
  );
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const approved = useMemo(() => members.filter((m) => m.status === "approved"), [members]);
  const requests = useMemo(() => members.filter((m) => m.status === "pending"), [members]);
  const { upcoming, past } = useMemo(() => splitEvents(events), [events]);

  const signIn = () => navigate(`/auth?redirect=${encodeURIComponent(location.pathname)}`);
  const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong.");

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-5xl space-y-4 px-4 pt-28 sm:px-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="mt-8 h-48 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (isError || !club) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-xl px-4 pt-28 pb-16">
          <EmptyState
            icon={Users}
            title={isError ? "Couldn't load this club" : "Club not found"}
            description={isError ? "Check your connection and try again." : "It may have been deleted by its founder."}
            action={{ label: "Browse clubs", to: "/community?tab=clubs" }}
          />
        </div>
        <Footer />
      </div>
    );
  }

  const meta = [clubKindLabel(club.community_type), club.city].filter(Boolean).join(" · ");

  const onJoin = () => {
    if (!userId) return signIn();
    join.mutate(undefined, {
      onSuccess: () => toast.success(club.is_private ? "Request sent. An admin will review it." : `Welcome to ${club.name}!`),
      onError: fail,
    });
  };

  const onSaveClub = (draft: ClubDraft) =>
    updateClub.mutate(clubDraftToRow(draft), {
      onSuccess: () => {
        setEditOpen(false);
        toast.success("Club saved");
      },
      onError: fail,
    });

  const onSaveEvent = (draft: EventDraft) =>
    saveEvent.mutate(
      {
        eventId: eventDialog.event?.id,
        fields: eventDraftToRow(draft),
        extras: convoyExtras(draft, eventDialog.event ? { route: eventDialog.event.route, whatsapp: editLink.data } : undefined),
      },
      {
        onSuccess: () => {
          toast.success(eventDialog.event ? "Event saved" : "Event created. You're going.");
          setEventDialog({ open: false });
        },
        onError: fail,
      },
    );

  const onRsvp = (eventId: string, current: RsvpStatus | null, next: RsvpStatus | null) => {
    if (!userId) return signIn();
    setRsvp.mutate(
      { eventId, userId, current, next },
      { onSuccess: () => next && toast.success(next === "going" ? "You're going" : "Marked as interested"), onError: fail },
    );
  };

  const runConfirm = () => {
    if (!confirm) return;
    const done = (msg: string) => () => {
      setConfirm(null);
      toast.success(msg);
    };
    if (confirm.kind === "leave") {
      removeMembership.mutate(confirm.membershipId, { onSuccess: done("You left the club"), onError: fail });
    } else if (confirm.kind === "remove") {
      removeMembership.mutate(confirm.member.id, { onSuccess: done("Member removed"), onError: fail });
    } else if (confirm.kind === "event") {
      deleteEvent.mutate(confirm.event.id, { onSuccess: done("Event deleted"), onError: fail });
    } else {
      deleteClub.mutate(undefined, {
        onSuccess: () => {
          toast.success("Club deleted");
          navigate("/community?tab=clubs", { replace: true });
        },
        onError: fail,
      });
    }
  };

  const confirmText = (c: Confirm): { title: string; body: string; action: string } => {
    switch (c.kind) {
      case "leave":
        return { title: "Leave this club?", body: club.is_private ? "To come back you'll need an admin to approve you again." : "You can join again any time.", action: "Leave" };
      case "remove":
        return { title: "Remove this member?", body: `${c.member.profile?.full_name || "They"} will no longer be in the club. They can ask to join again.`, action: "Remove" };
      case "event":
        return { title: "Delete this event?", body: "Everyone's RSVPs go with it. This can't be undone.", action: "Delete event" };
      case "club":
        return { title: `Delete ${club.name}?`, body: "Its events, RSVPs and memberships are deleted. This can't be undone.", action: "Delete club" };
    }
  };

  const joinButton = isMember ? null : isPending ? (
    <Button
      variant="outline"
      className="gap-1.5"
      disabled={removeMembership.isPending}
      onClick={() => membership && removeMembership.mutate(membership.id, { onSuccess: () => toast.success("Request cancelled"), onError: fail })}
    >
      <Clock className="h-4 w-4" aria-hidden="true" /> Requested · Cancel
    </Button>
  ) : (
    <Button onClick={onJoin} disabled={join.isPending}>
      {club.is_private ? "Ask to join" : "Join club"}
    </Button>
  );

  const eventCard = (ev: ClubEvent) => (
    <ClubEventCard
      key={ev.id}
      event={ev}
      userId={userId}
      onSignIn={signIn}
      canManage={ev.creator_id === userId || isAdmin}
      busy={setRsvp.isPending && setRsvp.variables?.eventId === ev.id}
      onRsvp={(current, next) => onRsvp(ev.id, current, next)}
      onEdit={() => setEventDialog({ open: true, event: ev })}
      onDelete={() => setConfirm({ kind: "event", event: ev })}
      context={
        ev.festival && (
          <>
            To{" "}
            <Link to={festivalPath(ev.festival)} className="font-medium text-primary hover:underline">
              {ev.festival.name}
            </Link>
          </>
        )
      }
    />
  );

  const dialogText = confirm ? confirmText(confirm) : null;

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={`${club.name}: ${meta} on Ridgeloom`}
        description={club.description || `${club.name}, a ${clubKindLabel(club.community_type).toLowerCase()} in the Ridgeloom community.`}
      />
      <Header />

      <div className="pt-16 lg:pt-[4.5rem]">
        {club.cover_image_url && (
          <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
            <img src={club.cover_image_url} alt="" className="aspect-[3/1] w-full rounded-2xl object-cover" loading="lazy" decoding="async" />
          </div>
        )}

        <PageHeader
          entity
          back={{ to: "/community?tab=clubs", label: "All clubs" }}
          eyebrow={meta}
          title={club.name}
          description={club.description}
          className="max-w-5xl"
          actions={
            <>
              {joinButton}
              {isAdmin && (
                <Button variant="outline" className="gap-1.5" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Edit club
                </Button>
              )}
              {!isFounder && (
                <ModerationMenu
                  targetType="club"
                  targetId={club.id}
                  ownerId={club.creator_id}
                  ownerName={club.creator?.full_name}
                  allowBlock={false}
                  className="h-10 w-10"
                  label="More options for this club"
                />
              )}
            </>
          }
        >
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4" aria-hidden="true" /> {memberLabel(club.member_count)}
            </span>
            {club.is_private && (
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4" aria-hidden="true" /> Private
              </span>
            )}
            {club.formation_year && <span>Est. {club.formation_year}</span>}
            {club.creator?.full_name && <span>Started by {club.creator.full_name}</span>}
            {isMember && (
              <span className="inline-flex items-center gap-1.5 text-primary">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {isAdmin ? "You're an admin" : "You're a member"}
              </span>
            )}
          </p>
        </PageHeader>

        <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
          {!canSee ? (
            <EmptyState
              icon={Lock}
              title="This club is private"
              description={
                isPending
                  ? "Your request is with the club's admins. You'll see events, posts and members once you're in."
                  : "Events, posts and members are for members. Ask to join and an admin will review it."
              }
              action={isPending ? undefined : { label: userId ? "Ask to join" : "Sign in to ask", onClick: onJoin }}
            />
          ) : (
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="mb-6 flex w-full justify-start overflow-x-auto sm:w-auto sm:inline-flex">
                <TabsTrigger value="events">Events</TabsTrigger>
                <TabsTrigger value="posts">Posts</TabsTrigger>
                <TabsTrigger value="members">
                  Members{isAdmin && requests.length > 0 ? ` · ${requests.length} new` : ""}
                </TabsTrigger>
                <TabsTrigger value="about">About</TabsTrigger>
              </TabsList>

              <TabsContent value="events" className="space-y-6">
                {isMember && upcoming.length > 0 && (
                  <Button className="gap-1.5" onClick={() => setEventDialog({ open: true })}>
                    <CalendarPlus className="h-4 w-4" aria-hidden="true" /> New event
                  </Button>
                )}
                {eventsLoading ? (
                  <Skeleton className="h-40 rounded-2xl" />
                ) : upcoming.length === 0 ? (
                  <EmptyState
                    icon={CalendarPlus}
                    title="No upcoming events"
                    description={
                      isMember
                        ? "Plan the next ride, trek or meetup and members can say they're coming."
                        : "Join the club to plan rides and meetups with its members."
                    }
                    action={isMember ? { label: "Plan an event", onClick: () => setEventDialog({ open: true }) } : undefined}
                  />
                ) : (
                  <div className="grid gap-4 lg:grid-cols-2">{upcoming.map(eventCard)}</div>
                )}
                {past.length > 0 && (
                  <section aria-labelledby="past-events" className="space-y-3">
                    <h2 id="past-events" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                      Past events
                    </h2>
                    <div className="grid gap-4 lg:grid-cols-2">{past.slice(0, 6).map(eventCard)}</div>
                  </section>
                )}
              </TabsContent>

              <TabsContent value="posts">
                <div className="max-w-2xl space-y-6">
                  {isMember && <PostComposer communityId={club.id} />}
                  {postsLoading ? (
                    <Skeleton className="h-40 rounded-2xl" />
                  ) : posts.length === 0 ? (
                    <EmptyState
                      icon={Users}
                      title="No posts in this club yet"
                      description={isMember ? "Share a road note or a photo from your last ride." : "Members' posts show up here."}
                    />
                  ) : (
                    posts.map((post) => <PostCard key={post.id} post={post} />)
                  )}
                </div>
              </TabsContent>

              <TabsContent value="members" className="space-y-8">
                {isAdmin && requests.length > 0 && (
                  <section aria-labelledby="join-requests" className="space-y-3">
                    <h2 id="join-requests" className="font-display text-xl">Join requests</h2>
                    <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                      {requests.map((m) => (
                        <li key={m.id} className="flex flex-wrap items-center gap-3 p-3">
                          <Person member={m} />
                          <div className="ml-auto flex gap-2">
                            <Button
                              size="sm"
                              disabled={updateMembership.isPending}
                              onClick={() =>
                                updateMembership.mutate({ membershipId: m.id, status: "approved" }, { onSuccess: () => toast.success("Approved"), onError: fail })
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={removeMembership.isPending}
                              onClick={() => removeMembership.mutate(m.id, { onSuccess: () => toast.success("Request declined"), onError: fail })}
                            >
                              Decline
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <ul aria-label="Members" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {approved.map((m) => {
                    const founder = m.user_id === club.creator_id;
                    const self = m.user_id === userId;
                    const manage = isAdmin && !founder && !self;
                    return (
                      <li key={m.id} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-card p-3">
                        <Person member={m} />
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          {founder ? (
                            <span className="inline-flex items-center gap-1 text-primary"><Crown className="h-3 w-3" aria-hidden="true" /> Founder</span>
                          ) : m.role === "admin" ? (
                            <span className="inline-flex items-center gap-1 text-primary"><Shield className="h-3 w-3" aria-hidden="true" /> Admin</span>
                          ) : m.role === "moderator" ? (
                            <span className="inline-flex items-center gap-1"><Shield className="h-3 w-3" aria-hidden="true" /> Moderator</span>
                          ) : null}
                          <span>Joined {new Date(m.joined_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</span>
                        </div>
                        {(manage || (self && !founder)) && (
                          <div className="flex flex-wrap gap-1 border-t border-border pt-2">
                            {manage && (
                              <>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={updateMembership.isPending}
                                  onClick={() =>
                                    updateMembership.mutate(
                                      { membershipId: m.id, role: m.role === "admin" ? "member" : "admin" },
                                      { onSuccess: () => toast.success(m.role === "admin" ? "No longer an admin" : "Made an admin"), onError: fail },
                                    )
                                  }
                                >
                                  {m.role === "admin" ? "Remove admin" : "Make admin"}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="gap-1 text-destructive hover:text-destructive"
                                  onClick={() => setConfirm({ kind: "remove", member: m })}
                                >
                                  <UserMinus className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                                </Button>
                              </>
                            )}
                            {self && !founder && membership && (
                              <Button size="sm" variant="ghost" onClick={() => setConfirm({ kind: "leave", membershipId: membership.id })}>
                                Leave club
                              </Button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </TabsContent>

              <TabsContent value="about" className="max-w-2xl space-y-8">
                <section className="space-y-2">
                  <h2 className="font-display text-xl">About</h2>
                  <p className="whitespace-pre-line break-words leading-relaxed text-foreground/85">
                    {club.about || club.description || "The admins haven't written an About yet."}
                  </p>
                </section>
                {club.rules && (
                  <section className="space-y-2">
                    <h2 className="font-display text-xl">Club rules</h2>
                    <p className="whitespace-pre-line break-words leading-relaxed text-foreground/85">{club.rules}</p>
                  </section>
                )}
                {isFounder && (
                  <section className="rounded-2xl border border-destructive/30 p-4">
                    <h2 className="font-medium">Delete the club</h2>
                    <p className="mt-1 text-sm text-muted-foreground">As the founder you can't leave the club, but you can delete it.</p>
                    <Button
                      variant="outline"
                      className="mt-3 gap-1.5 text-destructive hover:text-destructive"
                      onClick={() => setConfirm({ kind: "club" })}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete club
                    </Button>
                  </section>
                )}
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>

      <ClubFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        saving={updateClub.isPending}
        onSubmit={onSaveClub}
        initial={{
          name: club.name,
          community_type: club.community_type as ClubDraft["community_type"],
          city: club.city ?? "",
          description: club.description ?? "",
          about: club.about ?? "",
          rules: club.rules ?? "",
          is_private: club.is_private,
        }}
      />

      <ClubEventDialog
        open={eventDialog.open && !editLink.isLoading}
        onOpenChange={(open) => setEventDialog((s) => ({ ...s, open }))}
        saving={saveEvent.isPending}
        onSubmit={onSaveEvent}
        initial={eventDialog.event ? eventToDraft(eventDialog.event, editLink.data ?? "") : undefined}
      />

      <AlertDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        {dialogText && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{dialogText.title}</AlertDialogTitle>
              <AlertDialogDescription>{dialogText.body}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  runConfirm();
                }}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {dialogText.action}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>

      <Footer />
    </div>
  );
};

const Person = ({ member }: { member: ClubMember }) => (
  <Link to={`/user/${member.user_id}`} className="flex min-w-0 items-center gap-3 hover:opacity-85">
    <Avatar className="h-10 w-10 shrink-0">
      {member.profile?.avatar_url && <AvatarImage src={member.profile.avatar_url} alt="" />}
      <AvatarFallback className="text-xs">{initials(member.profile?.full_name)}</AvatarFallback>
    </Avatar>
    <span className="min-w-0 truncate text-sm font-medium">
      {member.profile?.full_name || "Traveller"}
      {member.profile?.is_verified && <CheckCircle2 className="ml-1 inline h-3.5 w-3.5 text-primary" aria-label="Verified" />}
    </span>
  </Link>
);

export default CommunityDetail;
