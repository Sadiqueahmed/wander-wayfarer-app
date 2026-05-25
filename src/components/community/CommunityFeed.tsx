import { useState } from "react";
import { useCommunityPosts } from "@/hooks/useCommunityPosts";
import PostCard from "./PostCard";
import RichComposerTrigger from "./RichComposerTrigger";
import TripInviteComposer from "./TripInviteComposer";
import StoriesRing from "./StoriesRing";
import StreakBadge from "./StreakBadge";
import NewPostsPill from "./NewPostsPill";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HandCoins, X, Route, Sparkles, UserCheck, Hash } from "lucide-react";
import { useNewPostsListener } from "@/hooks/useNewPostsListener";

interface CommunityFeedProps {
  composerInitialText?: string;
  onComposerClear?: () => void;
  tagFilter?: string | null;
  onClearTag?: () => void;
}

const CommunityFeed = ({ composerInitialText, onComposerClear, tagFilter, onClearTag }: CommunityFeedProps) => {
  const [costSharingFilter, setCostSharingFilter] = useState(false);
  const [showTripInvite, setShowTripInvite] = useState(false);
  const [feedType, setFeedType] = useState<"discover" | "following">("discover");
  const { postsQuery } = useCommunityPosts(feedType, tagFilter);
  const newPosts = useNewPostsListener();
  const allPosts = postsQuery.data?.pages.flat() || [];
  const posts = costSharingFilter
    ? allPosts.filter((p) => p.tags.includes("cost-sharing"))
    : allPosts;

  return (
    <div className="space-y-5">
      <NewPostsPill
        count={newPosts.count}
        onClick={() => {
          newPosts.reset();
          postsQuery.refetch();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
      <StreakBadge />
      <StoriesRing />
      <RichComposerTrigger
        composerInitialText={composerInitialText}
        onComposerClear={onComposerClear}
      />

        {tagFilter && (
          <div className="flex items-center gap-2 rounded-lg border bg-primary/5 px-3 py-2">
            <Hash className="h-4 w-4 text-primary" />
            <span className="text-sm">
              Filtering by <span className="font-semibold text-primary">#{tagFilter}</span>
            </span>
            <span className="text-xs text-muted-foreground">
              · {posts.length} post{posts.length !== 1 ? "s" : ""}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto h-7 gap-1 text-xs"
              onClick={onClearTag}
            >
              <X className="h-3 w-3" /> Clear
            </Button>
          </div>
        )}

        {/* Discover / Following tabs */}
        <Tabs value={feedType} onValueChange={(v) => setFeedType(v as "discover" | "following")}>
          <TabsList className="grid grid-cols-2 w-full max-w-xs">
            <TabsTrigger value="discover" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> Discover
            </TabsTrigger>
            <TabsTrigger value="following" className="gap-1.5">
              <UserCheck className="h-3.5 w-3.5" /> Following
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Post type toggles */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant={showTripInvite ? "default" : "outline"}
            size="sm"
            onClick={() => setShowTripInvite(!showTripInvite)}
            className="gap-1.5"
          >
            <Route className="h-3.5 w-3.5" />
            Trip Invite
            {showTripInvite && <X className="h-3 w-3 ml-1" />}
          </Button>
          <Button
            variant={costSharingFilter ? "default" : "outline"}
            size="sm"
            onClick={() => setCostSharingFilter(!costSharingFilter)}
            className="gap-1.5"
          >
            <HandCoins className="h-3.5 w-3.5" />
            Find Travel Buddies
            {costSharingFilter && <X className="h-3 w-3 ml-1" />}
          </Button>
          {costSharingFilter && (
            <span className="text-xs text-muted-foreground">
              Showing {posts.length} cost-sharing post{posts.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        {showTripInvite && <TripInviteComposer onClose={() => setShowTripInvite(false)} />}

        {postsQuery.isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-4 p-6 border rounded-lg">
              <div className="flex gap-3">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-48 w-full rounded-lg" />
            </div>
          ))
        ) : posts.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            {feedType === "following" ? (
              <>
                <p className="text-lg font-medium mb-2">Your following feed is empty</p>
                <p>Follow other travellers to see their posts here.</p>
              </>
            ) : (
              <>
                <p className="text-lg font-medium mb-2">No posts yet</p>
                <p>Be the first to share your travel experience!</p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
            {postsQuery.hasNextPage && (
              <div className="text-center">
                <Button
                  variant="outline"
                  onClick={() => postsQuery.fetchNextPage()}
                  disabled={postsQuery.isFetchingNextPage}
                >
                  {postsQuery.isFetchingNextPage ? "Loading..." : "Load More"}
                </Button>
              </div>
            )}
          </div>
        )}
    </div>
  );
};

export default CommunityFeed;
