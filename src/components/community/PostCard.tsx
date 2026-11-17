import { publicOrigin } from "@/lib/native/platform";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MessageSquare, Share2, MapPin, Bookmark, UserPlus, UserCheck, HandCoins, Eye, Route, Users, CheckCircle2, Languages, Loader2 } from "lucide-react";
import type { CommunityPost } from "@/hooks/useCommunityPosts";
import { usePostInteractions, useUserFollows } from "@/hooks/useCommunityPosts";
import { usePostReach } from "@/hooks/usePostReach";
import { useTripInvites } from "@/hooks/useTripInvites";
import { supabase } from "@/integrations/supabase/client";
import CommentSection from "./CommentSection";
import TripInviteChat from "./TripInviteChat";
import CompatibilityBadge from "./CompatibilityBadge";
import ReactionBar from "./ReactionBar";
import PollBlock from "./PollBlock";
import PresenceDot from "./PresenceDot";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import { useToast } from "@/hooks/use-toast";
import { invokeUserFunction } from "@/lib/aiAuth";

interface PostCardProps {
  post: CommunityPost;
  /** Open the comments straight away (the single-post page). */
  defaultShowComments?: boolean;
}

const PostCard = ({ post, defaultShowComments = false }: PostCardProps) => {
  const [showComments, setShowComments] = useState(defaultShowComments);
  const [showChat, setShowChat] = useState(false);
  const [tripInviteId, setTripInviteId] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [following, setFollowing] = useState(post.user_is_following || false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [targetLang, setTargetLang] = useState<"en" | "as">("en");
  const { toggleBookmark } = usePostInteractions();
  const { toggleFollow } = useUserFollows();
  const { trackView } = usePostReach();
  const { requestToJoin } = useTripInvites();
  const { toast } = useToast();
  const viewTracked = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const authorName = post.profiles?.full_name || "Anonymous";
  const initials = authorName.substring(0, 2).toUpperCase();
  const isTripInvite = post.tags.includes("trip-invite");
  const hasPoll = post.tags.includes("poll");
  const isVerified = post.profiles?.is_verified || false;
  const mutualCount = post.mutual_communities?.length || 0;
  const isOwnPost = currentUserId === post.user_id;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setCurrentUserId(data.session?.user?.id ?? null));
  }, []);

  // Track views via intersection observer
  useEffect(() => {
    if (viewTracked.current || !cardRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !viewTracked.current) {
          viewTracked.current = true;
          trackView.mutate(post.id);
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [post.id]);

  // Fetch trip_invite_id for this post if it's a trip invite
  useEffect(() => {
    if (!isTripInvite) return;
    (supabase as any)
      .from("trip_invites")
      .select("id")
      .eq("post_id", post.id)
      .limit(1)
      .then(({ data }: any) => {
        if (data?.[0]) setTripInviteId(data[0].id);
      });
  }, [post.id, isTripInvite]);

  const handleAskToJoin = async () => {
    if (!tripInviteId) return;
    setJoining(true);
    try {
      await requestToJoin.mutateAsync({ tripInviteId, message: "I'd love to join this trip!" });
      setShowChat(true);
    } catch {
      // Error handled by mutation
    } finally {
      setJoining(false);
    }
  };

  const handleOpenChat = () => {
    setShowChat(!showChat);
  };

  return (
    <Card ref={cardRef} className={`overflow-hidden hover:shadow-lg transition-shadow ${isTripInvite ? "border-primary/20" : ""}`}>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link to={`/user/${post.user_id}`} className="flex-shrink-0">
            <div className="relative">
              <Avatar className="h-10 w-10 ring-2 sm:h-12 sm:w-12 ring-transparent hover:ring-primary/30 transition-all cursor-pointer">
                <AvatarImage src={post.profiles?.avatar_url || getDefaultAvatar({ name: authorName })} />
                <AvatarFallback className="bg-primary/10 text-primary">{initials}</AvatarFallback>
              </Avatar>
              <PresenceDot
                lastSeenAt={(post.profiles as any)?.last_seen_at}
                className="absolute bottom-0 right-0"
              />
            </div>
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link to={`/user/${post.user_id}`} className="-my-2 inline-flex min-h-10 items-center font-semibold transition-colors hover:text-primary desk:my-0 desk:min-h-0">
                {authorName}
              </Link>
              {isVerified && (
                <CheckCircle2 className="h-4 w-4 text-accent flex-shrink-0" />
              )}
              {!isOwnPost && currentUserId && (
                <Button
                  variant="ghost"
                  size="sm"
                  className={`-my-2 h-10 gap-1 px-2 text-xs desk:my-0 desk:h-6 ${following ? "text-muted-foreground" : "text-primary"}`}
                  onClick={() => {
                    toggleFollow.mutate({ targetUserId: post.user_id, isFollowing: following });
                    setFollowing(!following);
                  }}
                >
                  {following ? <UserCheck className="h-3 w-3" /> : <UserPlus className="h-3 w-3" />}
                  {following ? "Following" : "Follow"}
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground flex-wrap">
              {isTripInvite && (
                <Badge variant="outline" className="text-[11px] gap-0.5 border-primary/30 text-primary mr-1">
                  <Route className="h-2.5 w-2.5" /> Trip Invite
                </Badge>
              )}
              {isTripInvite && !isOwnPost && <CompatibilityBadge authorId={post.user_id} />}
              {post.location && (
                <>
                  <MapPin className="h-3 w-3" />
                  <span>{post.location}</span>
                  <span>•</span>
                </>
              )}
              <span>{new Date(post.created_at).toLocaleDateString()}</span>
            </div>
            {mutualCount > 0 && (
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                <Users className="h-3 w-3" />
                {mutualCount} mutual communit{mutualCount === 1 ? "y" : "ies"}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-10 px-0 desk:w-auto desk:px-3"
            aria-label={post.user_has_bookmarked ? "Remove bookmark" : "Bookmark this post"}
            aria-pressed={post.user_has_bookmarked}
            onClick={() => toggleBookmark.mutate({ postId: post.id, bookmarked: post.user_has_bookmarked })}
          >
            <Bookmark className={`h-4 w-4 ${post.user_has_bookmarked ? "fill-primary text-primary" : ""}`} />
          </Button>
          <ModerationMenu targetType="post" targetId={post.id} ownerId={post.user_id} ownerName={authorName} />
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {/* Translate button */}
        <div className="flex items-center gap-2 mb-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground hover:text-primary -ml-2 gap-1 px-2 desk:ml-0 desk:h-7"
            disabled={translating}
            onClick={async () => {
              if (translatedText) {
                setTranslatedText(null);
                return;
              }
              setTranslating(true);
              try {
                const data = await invokeUserFunction<{ translatedText: string }>("translate", {
                  text: post.content,
                  targetLang,
                });
                setTranslatedText(data.translatedText);
              } catch (err) {
                toast({
                  title: "Couldn't translate",
                  description: err instanceof Error ? err.message : "Please try again.",
                  variant: "destructive",
                });
              } finally {
                setTranslating(false);
              }
            }}
          >
            {translating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Languages className="h-3 w-3" />}
            {translatedText ? "Show Original" : `Translate to ${targetLang === "en" ? "English" : "Assamese"}`}
          </Button>
          {!translatedText && (
            <Button
              variant="ghost"
              size="sm"
              className="px-1.5 text-[11px] text-muted-foreground desk:h-6"
              onClick={() => setTargetLang(targetLang === "en" ? "as" : "en")}
            >
              <Languages className="h-3 w-3 mr-1" aria-hidden="true" />{targetLang === "en" ? "Show in Assamese" : "Show in English"}
            </Button>
          )}
        </div>

        <p className="mb-4 leading-relaxed whitespace-pre-wrap">
          {translatedText || post.content}
        </p>

        {hasPoll && <PollBlock postId={post.id} />}

        {post.images.length > 0 && (
          <div
            className={`grid gap-2 mb-4 rounded-lg overflow-hidden ${
              post.images.length === 1 ? "grid-cols-1" : post.images.length === 2 ? "grid-cols-2" : "grid-cols-3"
            }`}
          >
            {post.images.map((img) => {
              const isVideo = /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(img.image_url);
              return isVideo ? (
                <video
                  key={img.id}
                  src={img.image_url}
                  controls
                  playsInline
                  className="w-full h-48 object-cover bg-espresso"
                />
              ) : (
                <img
                  key={img.id}
                  src={img.image_url}
                  alt=""
                  className="w-full h-48 object-cover hover:scale-105 transition-transform cursor-pointer"
                />
              );
            })}
          </div>
        )}

        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-4 items-center">
            {post.tags.includes("cost-sharing") && (
              <Badge className="bg-accent/20 text-accent-foreground border border-accent/30 gap-1 text-xs">
                <HandCoins className="h-3 w-3" />
                Looking for Buddies to split costs
              </Badge>
            )}
            {isTripInvite && tripInviteId && (
              <div className="flex gap-2 ml-auto">
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={handleOpenChat}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Chat
                </Button>
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={handleAskToJoin}
                  disabled={joining}
                >
                  <Users className="h-3.5 w-3.5" />
                  {joining ? "Sending..." : "Ask to Join"}
                </Button>
              </div>
            )}
            {post.tags.filter(t => t !== "cost-sharing" && t !== "trip-invite").map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs cursor-pointer hover:bg-primary hover:text-primary-foreground">
                #{tag}
              </Badge>
            ))}
          </div>
        )}

        {/* Trip Invite Real-time Chat */}
        {showChat && tripInviteId && (
          <div className="mb-4 animate-in slide-in-from-top-2 duration-300">
            <TripInviteChat tripInviteId={tripInviteId} organizerName={authorName} />
          </div>
        )}

        <div className="flex items-center justify-between border-t pt-3">
          <div className="flex gap-4">
            <ReactionBar postId={post.id} />
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-primary"
              onClick={() => setShowComments(!showComments)}
            >
              <MessageSquare className="h-4 w-4 mr-1" />
              {post.comments_count}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-primary"
              onClick={async () => {
                const url = `${publicOrigin()}/community#feed`;
                try {
                  if (navigator.share) {
                    await navigator.share({ title: authorName + " on Ridgeloom", text: post.content.slice(0, 80), url });
                  } else {
                    await navigator.clipboard.writeText(url);
                    toast({ title: "Link copied", description: "Share it anywhere." });
                  }
                } catch {
                  // user cancelled
                }
              }}
            >
              <Share2 className="h-4 w-4 mr-1" />
              Share
            </Button>
          </div>
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Eye className="h-3 w-3" />
            Reach
          </span>
        </div>

        {showComments && <CommentSection postId={post.id} />}
      </CardContent>
    </Card>
  );
};

export default PostCard;
