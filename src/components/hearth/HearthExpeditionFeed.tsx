/**
 * HearthExpeditionFeed — Pillar 1: Expedition Feed
 * Real community posts from Supabase, with an honest empty state when there are none.
 */
import { useState, type ReactNode } from "react";
import { Compass, ChevronDown, UserCheck } from "lucide-react";
import { useCommunityPosts } from "@/hooks/useCommunityPosts";
import PostCard from "@/components/community/PostCard";
import RichComposerTrigger from "@/components/community/RichComposerTrigger";
import StoriesRing from "@/components/community/StoriesRing";
import NewPostsPill from "@/components/community/NewPostsPill";
import { useNewPostsListener } from "@/hooks/useNewPostsListener";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/design";

/**
 * `afterComposer`: shown between the composer and the posts (the Riding soon strip on phones).
 * `app` (P11.8 B6a, 15-community): no composer card (a Post button does that), the
 * Moments row only when someone has one, and open full-width posts.
 */
const HearthExpeditionFeed = ({ afterComposer, app = false }: { afterComposer?: ReactNode; app?: boolean }) => {
  const [feedType, setFeedType] = useState<"discover" | "following">("discover");
  const [composerText, setComposerText] = useState("");
  const { postsQuery } = useCommunityPosts(feedType, null);
  const newPosts = useNewPostsListener();
  const allPosts = postsQuery.data?.pages.flat() || [];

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

      <StoriesRing hideWhenEmpty={app} />

      {!app && (
        <RichComposerTrigger
          composerInitialText={composerText}
          onComposerClear={() => setComposerText("")}
        />
      )}

      {afterComposer}

      {/* Discover / Following. The app (B6a) uses two small chips instead of the segmented box. */}
      {app ? (
        <div className="flex gap-2" role="group" aria-label="Which posts">
          {(["discover", "following"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFeedType(key)}
              aria-pressed={feedType === key}
              className={
                feedType === key
                  ? "min-h-9 rounded-full bg-foreground px-4 text-sm font-semibold text-background"
                  : "min-h-9 rounded-full border border-border px-4 text-sm font-medium text-muted-foreground"
              }
            >
              {key === "discover" ? "Discover" : "Following"}
            </button>
          ))}
        </div>
      ) : (
      <div
        className="inline-flex items-center rounded-xl p-1 gap-1"
        style={{ background: "hsl(var(--foreground) / 0.06)" }}
      >
        {([
          { key: "discover" as const, icon: Compass, label: "Discover" },
          { key: "following" as const, icon: UserCheck, label: "Following" },
        ]).map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            onClick={() => setFeedType(key)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 desk:min-h-9"
            style={{
              background: feedType === key ? "hsl(var(--card))" : "transparent",
              color: feedType === key ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
              boxShadow:
                feedType === key
                  ? "var(--shadow-sm)"
                  : "none",
            }}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>
      )}

      {/* Live Supabase Posts */}
      {postsQuery.isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl p-5 space-y-4"
              style={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--foreground) / 0.06)",
              }}
            >
              <div className="flex gap-3">
                <Skeleton className="h-11 w-11 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
              <Skeleton className="h-20 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : allPosts.length === 0 ? (
        <EmptyState
          icon={Compass}
          title={feedType === "following" ? "Nothing from people you follow yet" : "No posts yet"}
          description={
            feedType === "following"
              ? "Follow riders and travellers to see their road notes here."
              : "Be the first to share a road note or a photo from the Northeast."
          }
        />
      ) : (
        /* Live posts from Supabase */
        <div className={app ? "-mx-4 divide-y divide-border" : "space-y-4"} data-testid="community-posts">
          {allPosts.map((post) => (
            <PostCard key={post.id} post={post} variant={app ? "app" : "card"} />
          ))}
          {postsQuery.hasNextPage && (
            <div className="text-center pt-2">
              <button
                onClick={() => postsQuery.fetchNextPage()}
                disabled={postsQuery.isFetchingNextPage}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200"
                style={{
                  background: "hsl(var(--foreground) / 0.04)",
                  color: "hsl(var(--muted-foreground))",
                  border: "1px solid hsl(var(--foreground) / 0.08)",
                }}
              >
                <ChevronDown className="h-4 w-4" />
                {postsQuery.isFetchingNextPage ? "Loading…" : "Load More"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HearthExpeditionFeed;
