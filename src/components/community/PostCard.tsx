/**
 * A community post (Community redesign slice c): photo first, with ride-context
 * chips and one action row (react, comment, share, save). Road updates get
 * their own head (place, status, conditions, freshness) and a footer where
 * other riders say "Still true" or "Changed".
 */
import { publicOrigin } from "@/lib/native/platform";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { MessageSquare, Share2, MapPin, Bookmark, UserPlus, UserCheck, HandCoins, Route, Users, Flag, CheckCircle2, Languages, Loader2 } from "lucide-react";
import type { CommunityPost } from "@/hooks/useCommunityPosts";
import { usePostInteractions, useUserFollows, wasEdited } from "@/hooks/useCommunityPosts";
import OwnPostMenu from "./OwnPostMenu";
import { usePostReach } from "@/hooks/usePostReach";
import { useTripInvites } from "@/hooks/useTripInvites";
import { useAuth } from "@/hooks/useAuth";
import { useRoadVotes } from "@/hooks/useRoadUpdates";
import { supabase } from "@/integrations/supabase/client";
import CommentSection from "./CommentSection";
import TripInviteChat from "./TripInviteChat";
import CompatibilityBadge from "./CompatibilityBadge";
import ReactionBar from "./ReactionBar";
import PollBlock from "./PollBlock";
import PresenceDot from "./PresenceDot";
import { RoadUpdateFooter, RoadUpdateHead } from "./RoadUpdateParts";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import MomentRing from "@/components/community/moments/MomentRing";
import { useToast } from "@/hooks/use-toast";
import { invokeUserFunction } from "@/lib/aiAuth";
import { roadState, shortAge } from "@/lib/community/roadUpdates";
import { cn } from "@/lib/utils";
import { needsTranslation } from "@/lib/community/postText";

interface PostCardProps {
  /** The app's open post (P11.8 B6a, 15-community): no card, the photo inset and rounded, a light action row. */
  variant?: "card" | "app";
  post: CommunityPost;
  /** Open the comments straight away (the single-post page). */
  defaultShowComments?: boolean;
}

const isVideo = (url: string) => /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(url);

/** Photos edge to edge: one big, two side by side, three or more as one big and a row. */
const Media = ({ images }: { images: CommunityPost["images"] }) => {
  if (!images || images.length === 0) return null;
  const sorted = [...images].sort((a, b) => a.display_order - b.display_order);
  const item = (img: (typeof sorted)[number], className: string) =>
    isVideo(img.image_url) ? (
      <video key={img.id} src={img.image_url} controls playsInline className={cn("w-full bg-espresso object-cover", className)} />
    ) : (
      <img key={img.id} src={img.image_url} alt="" loading="lazy" className={cn("w-full object-cover", className)} />
    );
  if (sorted.length === 1) return <div className="bg-muted">{item(sorted[0], "aspect-[4/3] max-h-[32rem]")}</div>;
  if (sorted.length === 2) return <div className="grid grid-cols-2 gap-0.5 bg-muted">{sorted.map((i) => item(i, "aspect-square"))}</div>;
  const [first, ...rest] = sorted;
  const row = rest.slice(0, 3);
  return (
    <div className="grid gap-0.5 bg-muted">
      {item(first, "aspect-[16/9]")}
      <div className={cn("grid gap-0.5", row.length === 2 ? "grid-cols-2" : "grid-cols-3")}>{row.map((i) => item(i, "aspect-square"))}</div>
    </div>
  );
};

const ContextChip = ({ icon, children, to }: { icon?: ReactNode; children: ReactNode; to?: string }) => {
  const cls = "inline-flex max-w-full items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-sm font-medium text-foreground/80";
  return (
    <li className="min-w-0">
      {to ? (
        <Link to={to} className={cn(cls, "hover:text-foreground hover:underline")}>
          {icon}
          <span className="truncate">{children}</span>
        </Link>
      ) : (
        <span className={cls}>
          {icon}
          <span className="truncate">{children}</span>
        </span>
      )}
    </li>
  );
};

const PostCard = ({ post, defaultShowComments = false, variant = "card" }: PostCardProps) => {
  const app = variant === "app";
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const currentUserId = user?.id ?? null;
  const [showComments, setShowComments] = useState(defaultShowComments);
  const [showChat, setShowChat] = useState(false);
  const [tripInviteId, setTripInviteId] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [following, setFollowing] = useState(post.user_is_following || false);
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  // Long posts are cut to six lines in the feed; the single-post page shows them whole.
  const clampable = !defaultShowComments;
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  const { toggleBookmark } = usePostInteractions();
  const { toggleFollow } = useUserFollows();
  const { trackView } = usePostReach();
  const { requestToJoin } = useTripInvites();
  const { toast } = useToast();
  const viewTracked = useRef(false);
  const cardRef = useRef<HTMLElement>(null);

  const authorName = post.profiles?.full_name || "Anonymous";
  const initials = authorName.substring(0, 2).toUpperCase();
  const tags = post.tags ?? [];
  const isTripInvite = tags.includes("trip-invite");
  const hasPoll = tags.includes("poll");
  const isRoad = post.post_type === "road_update" && !!post.road_place;
  const isVerified = post.profiles?.is_verified || false;
  const mutualCount = post.mutual_communities?.length || 0;
  const isOwnPost = currentUserId === post.user_id;
  const avatar = post.profiles?.avatar_url || getDefaultAvatar({ name: authorName });

  const votesQuery = useRoadVotes(post.id, isRoad);
  const votes = votesQuery.data ?? [];
  const road = isRoad ? roadState(post.created_at, votes) : null;

  // Count a view once half the card has been on screen.
  useEffect(() => {
    if (viewTracked.current || !cardRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !viewTracked.current) {
          viewTracked.current = true;
          trackView.mutate(post.id);
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(cardRef.current);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id]);

  // A trip invite's id, for Ask to join and its chat.
  useEffect(() => {
    if (!isTripInvite) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase as any)
      .from("trip_invites")
      .select("id")
      .eq("post_id", post.id)
      .limit(1)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .then(({ data }: any) => {
        if (data?.[0]) setTripInviteId(data[0].id);
      });
  }, [post.id, isTripInvite]);

  const signIn = () => navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);

  const handleAskToJoin = async () => {
    if (!tripInviteId) return;
    setJoining(true);
    try {
      await requestToJoin.mutateAsync({ tripInviteId, message: "I'd love to join this trip!" });
      setShowChat(true);
    } catch {
      // The mutation shows its own error.
    } finally {
      setJoining(false);
    }
  };

  // Offer "Read more" only when the six-line cut actually hides text.
  useEffect(() => {
    if (!clampable || expanded) return;
    const el = textRef.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [clampable, expanded, post.content, translatedText]);

  const translate = async () => {
    if (translatedText) return setTranslatedText(null);
    setTranslating(true);
    try {
      const data = await invokeUserFunction<{ translatedText: string }>("translate", { text: post.content, targetLang: "en" });
      setTranslatedText(data.translatedText);
    } catch (err) {
      toast({ title: "Couldn't translate", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setTranslating(false);
    }
  };

  const share = async () => {
    const url = `${publicOrigin()}/community/post/${post.id}`;
    const title = isRoad ? `Road update: ${post.road_place}` : `${authorName} on Ridgeloom`;
    try {
      if (navigator.share) await navigator.share({ title, text: post.content.slice(0, 80), url });
      else {
        await navigator.clipboard.writeText(url);
        toast({ title: "Link copied", description: "Share it anywhere." });
      }
    } catch {
      // Cancelled.
    }
  };

  const save = () => {
    if (!currentUserId) return signIn();
    toggleBookmark.mutate({ postId: post.id, bookmarked: post.user_has_bookmarked });
  };

  const menu = isOwnPost ? (
    <OwnPostMenu
      post={post}
      showPlace={!isRoad}
      // On the post's own page there's nothing left to show.
      onDeleted={() => location.pathname.startsWith("/community/post/") && navigate("/community", { replace: true })}
    />
  ) : (
    <ModerationMenu targetType="post" targetId={post.id} ownerId={post.user_id} ownerName={authorName} />
  );

  const header = (
    <div className="flex items-center gap-3">
      <div className="relative shrink-0">
        <MomentRing
          userId={post.user_id}
          name={authorName}
          otherwise={(face) => (
            <Link to={`/user/${post.user_id}`} className="block" aria-label={authorName}>
              {face}
            </Link>
          )}
        >
          <Avatar className="h-11 w-11">
            <AvatarImage src={avatar} alt="" />
            <AvatarFallback className="bg-primary/10 text-primary">{initials}</AvatarFallback>
          </Avatar>
        </MomentRing>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <PresenceDot lastSeenAt={(post.profiles as any)?.last_seen_at} className="absolute bottom-0 right-0" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-1.5">
          <Link to={`/user/${post.user_id}`} className="-my-2 inline-flex min-h-10 items-center font-semibold text-foreground hover:underline desk:my-0 desk:min-h-0">
            {authorName}
          </Link>
          {isVerified && <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-label="Verified" />}
          {!isOwnPost && currentUserId && (
            <Button
              variant="ghost"
              size="sm"
              className={cn("-my-2 h-10 gap-1 px-2 text-xs desk:my-0 desk:h-6", following ? "text-muted-foreground" : "text-primary")}
              onClick={() => {
                toggleFollow.mutate({ targetUserId: post.user_id, isFollowing: following });
                setFollowing(!following);
              }}
            >
              {following ? <UserCheck className="h-3 w-3" aria-hidden="true" /> : <UserPlus className="h-3 w-3" aria-hidden="true" />}
              {following ? "Following" : "Follow"}
            </Button>
          )}
        </div>
        <p className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
          {post.location && (
            <>
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{post.location}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <time dateTime={post.created_at} title={new Date(post.created_at).toLocaleString()}>
            {shortAge(post.created_at)}
          </time>
          {wasEdited(post.created_at, post.updated_at) && (
            <>
              <span aria-hidden="true">·</span>
              <span title={`Edited ${new Date(post.updated_at).toLocaleString()}`}>edited</span>
            </>
          )}
          {mutualCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {mutualCount} shared club{mutualCount === 1 ? "" : "s"}
              </span>
            </>
          )}
        </p>
      </div>
      {menu}
    </div>
  );

  const showTranslate = needsTranslation(post.content);
  const showReadMore = clampable && !expanded && overflows;
  const body = (
    <div>
      <p
        ref={textRef}
        className={cn("whitespace-pre-wrap break-words leading-relaxed text-foreground", clampable && !expanded && "line-clamp-6")}
      >
        {translatedText || post.content}
      </p>
      {(showReadMore || showTranslate) && (
        <div className="mt-1 flex flex-wrap items-center gap-x-4">
          {showReadMore && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex min-h-10 items-center text-sm font-medium text-foreground/70 hover:text-foreground hover:underline desk:min-h-0"
            >
              Read more
            </button>
          )}
          {showTranslate && (
            <button type="button" onClick={translate} disabled={translating} className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-river hover:underline desk:min-h-0">
              {translating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Languages className="h-3.5 w-3.5" aria-hidden="true" />}
              {translatedText ? "Show original" : "Translate"}
            </button>
          )}
        </div>
      )}
    </div>
  );

  const extraTags = tags.filter((t) => !["cost-sharing", "trip-invite", "poll"].includes(t));
  const chips = [
    post.convoy ? (
      <ContextChip key="convoy" to={`/convoys/${post.convoy.id}`} icon={<Flag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />}>
        From the ride: {post.convoy.title}
      </ContextChip>
    ) : null,
    post.community ? (
      <ContextChip key="club" to={`/community/${post.community.id}`} icon={<Users className="h-3.5 w-3.5" aria-hidden="true" />}>
        With {post.community.name}
      </ContextChip>
    ) : null,
    isTripInvite ? (
      <ContextChip key="trip" icon={<Route className="h-3.5 w-3.5 text-primary" aria-hidden="true" />}>
        Trip invite
      </ContextChip>
    ) : null,
    tags.includes("cost-sharing") ? (
      <ContextChip key="cost" icon={<HandCoins className="h-3.5 w-3.5" aria-hidden="true" />}>
        Splitting costs
      </ContextChip>
    ) : null,
    ...extraTags.map((t) => <ContextChip key={`t-${t}`}>#{t}</ContextChip>),
  ].filter(Boolean);

  const action =
    "flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

  return (
    <article
      ref={cardRef}
      aria-label={isRoad ? `Road update: ${post.road_place}` : `Post by ${authorName}`}
      className={cn(
        app ? "py-2" : "overflow-hidden rounded-2xl border bg-card",
        !app && (isRoad ? "border-accent/25" : "border-border"),
      )}
      data-variant={app ? "app" : undefined}
    >
      {isRoad && road ? (
        <div className={cn("space-y-3", app ? "mx-4 rounded-2xl bg-accent/[0.08] p-4" : "bg-accent/[0.06] p-4 sm:p-5")}>
          <RoadUpdateHead place={post.road_place!} status={post.road_status} flags={post.road_flags ?? []} state={road} menu={menu} />
          {body}
        </div>
      ) : (
        <div className="space-y-3 p-4 sm:p-5">
          {header}
          {body}
          {hasPoll && <PollBlock postId={post.id} />}
          {isTripInvite && !isOwnPost && <CompatibilityBadge authorId={post.user_id} />}
        </div>
      )}

      {app ? (
        post.images?.length ? (
          <div className="mx-4 overflow-hidden rounded-2xl">
            <Media images={post.images} />
          </div>
        ) : null
      ) : (
        <Media images={post.images} />
      )}

      {(chips.length > 0 || (isTripInvite && tripInviteId)) && (
        <div className="flex flex-wrap items-center gap-2 px-4 pt-3 sm:px-5">
          {chips.length > 0 && <ul className="flex min-w-0 flex-wrap gap-1.5">{chips}</ul>}
          {isTripInvite && tripInviteId && (
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setShowChat(!showChat)}>
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Chat
              </Button>
              <Button size="sm" className="gap-1.5" onClick={handleAskToJoin} disabled={joining}>
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {joining ? "Sending..." : "Ask to join"}
              </Button>
            </div>
          )}
        </div>
      )}

      {showChat && tripInviteId && (
        <div className="px-4 pt-3 sm:px-5">
          <TripInviteChat tripInviteId={tripInviteId} organizerName={authorName} />
        </div>
      )}

      {isRoad && road && (
        <div className="mx-4 mt-3 border-t border-border pt-3 sm:mx-5">
          <RoadUpdateFooter
            postId={post.id}
            authorId={post.user_id}
            authorName={authorName}
            authorAvatar={post.profiles?.avatar_url ?? null}
            userId={currentUserId}
            votes={votes}
            state={road}
          />
        </div>
      )}

      <div className={cn("mt-3 grid grid-cols-4 py-1", app ? "mx-1" : "mx-2 border-t border-border")}>
        <div className="flex justify-center [&>button]:min-h-11 [&>button]:w-full">
          <ReactionBar postId={post.id} />
        </div>
        <button
          type="button"
          className={action}
          onClick={() => setShowComments(!showComments)}
          aria-expanded={showComments}
          aria-label={`Comments (${post.comments_count})`}
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" /> {post.comments_count > 0 ? post.comments_count : null}
        </button>
        <button type="button" className={action} onClick={share}>
          <Share2 className="h-4 w-4" aria-hidden="true" /> Share
        </button>
        <button type="button" className={cn(action, post.user_has_bookmarked && "text-primary")} aria-pressed={post.user_has_bookmarked} onClick={save}>
          <Bookmark className={cn("h-4 w-4", post.user_has_bookmarked && "fill-primary")} aria-hidden="true" />
          {post.user_has_bookmarked ? "Saved" : "Save"}
        </button>
      </div>

      {showComments && (
        <div className="px-4 pb-4 sm:px-5">
          <CommentSection postId={post.id} />
        </div>
      )}
    </article>
  );
};

export default PostCard;
