import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Heart, MessageSquare, Share2, MapPin, Bookmark, UserPlus, HandCoins, Eye, Route, Users, CheckCircle2 } from "lucide-react";
import type { CommunityPost } from "@/hooks/useCommunityPosts";
import { usePostInteractions } from "@/hooks/useCommunityPosts";
import { usePostReach } from "@/hooks/usePostReach";
import CommentSection from "./CommentSection";

interface PostCardProps {
  post: CommunityPost;
}

const PostCard = ({ post }: PostCardProps) => {
  const [showComments, setShowComments] = useState(false);
  const { toggleLike, toggleBookmark } = usePostInteractions();
  const { trackView } = usePostReach();
  const viewTracked = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const authorName = post.profiles?.full_name || "Anonymous";
  const initials = authorName.substring(0, 2).toUpperCase();
  const isTripInvite = post.tags.includes("trip-invite");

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

  return (
    <Card ref={cardRef} className={`overflow-hidden hover:shadow-lg transition-shadow ${isTripInvite ? "border-primary/20" : ""}`}>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <Avatar className="h-12 w-12">
            <AvatarImage src={post.profiles?.avatar_url || "/placeholder.svg"} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold">{authorName}</h4>
              {/* Verified badge placeholder — will show when is_verified is true */}
              <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                <UserPlus className="h-3 w-3" />
              </Button>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {isTripInvite && (
                <Badge variant="outline" className="text-[10px] gap-0.5 border-primary/30 text-primary mr-1">
                  <Route className="h-2.5 w-2.5" /> Trip Invite
                </Badge>
              )}
              {post.location && (
                <>
                  <MapPin className="h-3 w-3" />
                  {post.location} •{" "}
                </>
              )}
              {new Date(post.created_at).toLocaleDateString()}
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleBookmark.mutate({ postId: post.id, bookmarked: post.user_has_bookmarked })}
          >
            <Bookmark className={`h-4 w-4 ${post.user_has_bookmarked ? "fill-primary text-primary" : ""}`} />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        <p className="mb-4 leading-relaxed whitespace-pre-wrap">{post.content}</p>

        {post.images.length > 0 && (
          <div
            className={`grid gap-2 mb-4 rounded-lg overflow-hidden ${
              post.images.length === 1 ? "grid-cols-1" : post.images.length === 2 ? "grid-cols-2" : "grid-cols-3"
            }`}
          >
            {post.images.map((img) => (
              <img
                key={img.id}
                src={img.image_url}
                alt=""
                className="w-full h-48 object-cover hover:scale-105 transition-transform cursor-pointer"
              />
            ))}
          </div>
        )}

        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-4">
            {post.tags.includes("cost-sharing") && (
              <Badge className="bg-accent/20 text-accent-foreground border border-accent/30 gap-1 text-xs">
                <HandCoins className="h-3 w-3" />
                Looking for Buddies to split costs
              </Badge>
            )}
            {isTripInvite && (
              <Button size="sm" className="gap-1.5 ml-auto">
                <Users className="h-3.5 w-3.5" />
                Ask to Join
              </Button>
            )}
            {post.tags.filter(t => t !== "cost-sharing" && t !== "trip-invite").map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs cursor-pointer hover:bg-primary hover:text-primary-foreground">
                #{tag}
              </Badge>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between border-t pt-3">
          <div className="flex gap-4">
            <Button
              variant="ghost"
              size="sm"
              className={post.user_has_liked ? "text-destructive" : "text-muted-foreground hover:text-destructive"}
              onClick={() => toggleLike.mutate({ postId: post.id, liked: post.user_has_liked })}
            >
              <Heart className={`h-4 w-4 mr-1 ${post.user_has_liked ? "fill-current" : ""}`} />
              {post.likes_count}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-primary"
              onClick={() => setShowComments(!showComments)}
            >
              <MessageSquare className="h-4 w-4 mr-1" />
              {post.comments_count}
            </Button>
            <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-primary">
              <Share2 className="h-4 w-4 mr-1" />
            </Button>
          </div>
          {/* Reach counter */}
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
