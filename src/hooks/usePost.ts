import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { CommunityPost } from "@/hooks/useCommunityPosts";

/**
 * One community post, for /community/post/:id (notification links).
 * Kept under the "community-posts" key as a one-item array so likes,
 * bookmarks and comments patch it the same way they patch the feed.
 * Empty when the post is gone or private to a club you're not in (RLS).
 */
export function usePost(id: string | undefined) {
  return useQuery({
    queryKey: ["community-posts", "single", id],
    enabled: !!id,
    queryFn: async (): Promise<CommunityPost[]> => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { data: post, error } = await supabase
        .from("community_posts")
        .select(
          "*, convoy:community_events!community_posts_event_id_fkey(id, title), post_images(id, image_url, display_order), post_likes(user_id), post_comments(id)",
        )
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      if (!post) return [];

      const [{ data: profile }, bookmark, follow] = await Promise.all([
        supabase
          .from("profiles")
          .select("user_id, full_name, avatar_url, is_verified, bio, location")
          .eq("user_id", post.user_id)
          .maybeSingle(),
        user
          ? supabase.from("post_bookmarks").select("post_id").eq("post_id", post.id).eq("user_id", user.id).maybeSingle()
          : Promise.resolve({ data: null }),
        user
          ? supabase
              .from("user_follows")
              .select("following_id")
              .eq("follower_id", user.id)
              .eq("following_id", post.user_id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      const likes = (post.post_likes ?? []) as { user_id: string }[];
      return [
        {
          ...(post as unknown as CommunityPost),
          tags: post.tags ?? [],
          profiles: profile ?? null,
          images: [...((post.post_images ?? []) as CommunityPost["images"])].sort((a, b) => a.display_order - b.display_order),
          likes_count: likes.length,
          comments_count: (post.post_comments ?? []).length,
          user_has_liked: !!user && likes.some((l) => l.user_id === user.id),
          user_has_bookmarked: !!bookmark.data,
          user_is_following: !!follow.data,
          mutual_communities: [],
        },
      ];
    },
  });
}
