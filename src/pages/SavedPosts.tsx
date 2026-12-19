import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PostCard from "@/components/community/PostCard";
import SEO from "@/components/SEO";
import { Bookmark, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useSearchParams } from "react-router-dom";
import StayCard from "@/components/stays/StayCard";
import { useSavedStays } from "@/hooks/useSaved";
import { cn } from "@/lib/utils";
import { isNative } from "@/lib/native/platform";
import { Skeleton } from "@/components/ui/skeleton";
import type { CommunityPost } from "@/hooks/useCommunityPosts";

async function fetchSavedPosts(): Promise<{ authed: boolean; posts: CommunityPost[] }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { authed: false, posts: [] };

  const { data: bookmarks } = await (supabase as any)
    .from("post_bookmarks")
    .select("post_id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const ids = (bookmarks || []).map((b: any) => b.post_id);
  if (!ids.length) return { authed: true, posts: [] };

  const { data: posts } = await (supabase as any)
    .from("community_posts")
    .select("*")
    .in("id", ids);

  const userIds = [...new Set((posts || []).map((p: any) => p.user_id))] as string[];
  const [{ data: profiles }, { data: images }, { data: likeRows }, { data: commentRows }] = await Promise.all([
    supabase.from("profiles").select("user_id, full_name, avatar_url, is_verified").in("user_id", userIds.length ? userIds : ["__none__"]),
    (supabase as any).from("post_images").select("id, post_id, image_url, display_order").in("post_id", ids),
    (supabase as any).from("post_likes").select("post_id").in("post_id", ids),
    (supabase as any).from("post_comments").select("post_id").in("post_id", ids),
  ]);

  const { data: myLikes } = await (supabase as any)
    .from("post_likes").select("post_id").eq("user_id", user.id).in("post_id", ids);
  const likedSet = new Set((myLikes || []).map((l: any) => l.post_id));

  const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));
  const order = new Map<string, number>(ids.map((id: string, i: number) => [id, i]));

  const merged: CommunityPost[] = (posts || [])
    .map((p: any) => ({
      ...p,
      profiles: profileMap.get(p.user_id) || null,
      images: (images || []).filter((i: any) => i.post_id === p.id).sort((a: any, b: any) => a.display_order - b.display_order),
      likes_count: (likeRows || []).filter((l: any) => l.post_id === p.id).length,
      comments_count: (commentRows || []).filter((c: any) => c.post_id === p.id).length,
      user_has_liked: likedSet.has(p.id),
      user_has_bookmarked: true,
    }))
    .sort((a: any, b: any) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

  return { authed: true, posts: merged };
}

/** /saved?tab=stays: stays saved from cards, the map or a listing (P5.8 follow-up). */
const SavedStaysList = () => {
  const { stays, isLoading } = useSavedStays();
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (!stays.length) {
    return (
      <div className="text-center py-16 border rounded-lg">
        <Bookmark className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
        <p className="text-muted-foreground">No saved stays yet. Tap the bookmark on any stay to shortlist it for a ride.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/stays">Browse stays</Link>
        </Button>
      </div>
    );
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {stays.map((stay) => (
        <li key={stay.id} className="flex">
          <StayCard stay={stay} />
        </li>
      ))}
    </ul>
  );
};

const TABS = [
  ["stays", "Stays"],
  ["posts", "Posts"],
] as const;

const SavedPosts = () => {
  const [params, setParams] = useSearchParams();
  // No tab = posts, so old /saved links still open saved posts.
  const tab = params.get("tab") === "stays" ? "stays" : "posts";
  const { data, isLoading: postsLoading } = useQuery({
    queryKey: ["saved-posts"],
    queryFn: fetchSavedPosts,
    enabled: tab === "posts",
  });
  const isLoading = tab === "posts" && postsLoading;
  const app = isNative();

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Saved — Ridgeloom"
        description="Stays and community posts you saved on Ridgeloom."
        canonical="/saved"
      />
      <Header />
      <div className={cn("container mx-auto px-4 pb-8 lg:pt-28", app ? "pt-[4.5rem]" : "pt-24", tab === "stays" ? "max-w-4xl" : "max-w-2xl")}>
        {/* One title per screen in the app (R1.61b): the bar says Saved. */}
        <div className={cn("mb-4 flex items-center gap-2", app && "sr-only")}>
          <Bookmark className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold">Saved</h1>
        </div>
        <div role="tablist" aria-label="Saved" className="mb-6 flex gap-1 border-b border-border">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setParams(id === "posts" ? {} : { tab: id }, { replace: true })}
              className={cn(
                "-mb-px h-11 border-b-2 px-4 text-sm font-semibold transition-colors",
                tab === id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "stays" && <SavedStaysList />}

        {tab === "posts" && isLoading && (
          <div className="space-y-4">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}

        {tab === "posts" && !isLoading && data && !data.authed && (
          <div className="text-center py-16 border rounded-lg">
            <p className="text-muted-foreground mb-4">Sign in to view your saved posts.</p>
            <Button asChild>
              <Link to="/auth"><LogIn className="h-4 w-4 mr-2" /> Sign in</Link>
            </Button>
          </div>
        )}

        {tab === "posts" && !isLoading && data?.authed && data.posts.length === 0 && (
          <div className="text-center py-16 border rounded-lg">
            <Bookmark className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground">No saved posts yet. Tap the bookmark icon on any post to save it.</p>
            <Button asChild variant="outline" className="mt-4">
              <Link to="/community">Browse Community</Link>
            </Button>
          </div>
        )}

        {tab === "posts" && !isLoading && data?.posts && data.posts.length > 0 && (
          <div className="space-y-4">
            {data.posts.map((p) => <PostCard key={p.id} post={p} />)}
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default SavedPosts;