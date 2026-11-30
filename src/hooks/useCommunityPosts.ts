import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Note: These tables were created via migration. The generated types may not include them yet.
// We use type assertions where needed to work with the new tables.
import { useToast } from "@/hooks/use-toast";
import { track } from "@/lib/telemetry/analytics";
import { freshRoadFeedFilter } from "@/hooks/useRoadUpdates";
import { postImagePath } from "@/lib/community/ownPost";
import { chronological, mayHaveEarlier } from "@/lib/threadPage";
import { useRefetchOnGrow, useThreadLimit } from "@/hooks/useThreadLimit";
export { wasEdited } from "@/lib/community/ownPost";

export interface CommunityPost {
  id: string;
  user_id: string;
  content: string;
  location: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
    is_verified?: boolean;
    bio?: string | null;
    location?: string | null;
  } | null;
  images: { id: string; image_url: string; display_order: number }[];
  likes_count: number;
  comments_count: number;
  user_has_liked: boolean;
  user_has_bookmarked: boolean;
  user_is_following?: boolean;
  mutual_communities?: string[];
  /** The club it was posted in (the main feed loads the name for the card's chip). */
  community_id?: string | null;
  community?: { id: string; name: string } | null;
  /** Road updates (slice c): post_type "road_update" with these filled. */
  post_type?: string;
  road_place?: string | null;
  road_status?: string | null;
  road_flags?: string[];
  /** A post from a convoy's ride (Ride to the festival, step 4). Null when hidden from you. */
  event_id?: string | null;
  convoy?: { id: string; title: string } | null;
}

/** Which of these posts the rider has saved. */
export async function savedPostIds(userId: string, postIds: string[]): Promise<Set<string>> {
  if (!postIds.length) return new Set();
  const { data } = await supabase.from("post_bookmarks").select("post_id").eq("user_id", userId).in("post_id", postIds);
  return new Set((data ?? []).map((b) => b.post_id));
}

/** Uploads a post's photos in order and links them to the post. Failed uploads are skipped. */
export async function uploadPostImages(userId: string, postId: string, files: File[]) {
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const filePath = `${userId}/${postId}/${Date.now()}_${i}.${file.name.split(".").pop()}`;
    const { error: uploadError } = await supabase.storage.from("community-images").upload(filePath, file);
    if (uploadError) continue;
    const {
      data: { publicUrl },
    } = supabase.storage.from("community-images").getPublicUrl(filePath);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase as any).from("post_images").insert({ post_id: postId, image_url: publicUrl, display_order: i });
  }
}

const PAGE_SIZE = 10;

export function useCommunityPosts(
  feedType: "discover" | "following" = "discover",
  tagFilter?: string | null,
) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const postsQuery = useInfiniteQuery({
    queryKey: ["community-posts", feedType, tagFilter || null],
    queryFn: async ({ pageParam = 0 }) => {
      const { data: { user } } = await supabase.auth.getUser();
      const from = pageParam * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      // For "following" feed, fetch the list of authors first
      let followingIds: string[] | null = null;
      if (feedType === "following") {
        if (!user) return [];
        const { data: follows } = await (supabase as any)
          .from("user_follows")
          .select("following_id")
          .eq("follower_id", user.id);
        followingIds = (follows || []).map((f: any) => f.following_id);
        if (!followingIds.length) return [];
      }

      let query = (supabase as any)
        .from("community_posts")
        .select(`
          *,
          community:communities(id, name),
          convoy:community_events!community_posts_event_id_fkey(id, title),
          post_images(id, image_url, display_order),
          post_likes(user_id),
          post_comments(id)
        `)
        .order("created_at", { ascending: false })
        .range(from, to);
      if (followingIds) query = query.in("user_id", followingIds);
      if (tagFilter) query = query.contains("tags", [tagFilter]);
      query = query.or(await freshRoadFeedFilter());
      const { data: posts, error } = await query;

      if (error) throw error;

      // Fetch profiles for all post authors
      const userIds = [...new Set((posts || []).map((p: any) => p.user_id))];
      const { data: profiles } = userIds.length
        ? await supabase
            .from("profiles")
            // last_seen_at (the presence dot) is for signed-in riders only.
            .select(`user_id, full_name, avatar_url, is_verified, bio, location${user ? ", last_seen_at" : ""}`)
            .in("user_id", userIds as string[])
        : { data: [] };

      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      // Fetch follow status and mutual communities for current user
      let followingSet = new Set<string>();
      const saved = user ? await savedPostIds(user.id, (posts || []).map((p: any) => p.id)) : new Set<string>();
      let myCommIds = new Set<string>();
      const authorCommMap = new Map<string, string[]>();

      if (user && userIds.length) {
        const [followsRes, myCommsRes, authorCommsRes] = await Promise.all([
          supabase.from("user_follows").select("following_id").eq("follower_id", user.id).in("following_id", userIds as string[]),
          supabase.from("community_members").select("community_id").eq("user_id", user.id).eq("status", "approved"),
          supabase.from("community_members").select("user_id, community_id").in("user_id", userIds as string[]),
        ]);
        followingSet = new Set((followsRes.data || []).map((f) => f.following_id));
        myCommIds = new Set((myCommsRes.data || []).map((c) => c.community_id));

        // Build per-author mutual communities
        for (const row of (authorCommsRes.data || [])) {
          if (myCommIds.has(row.community_id) && row.user_id !== user.id) {
            const existing = authorCommMap.get(row.user_id) || [];
            existing.push(row.community_id);
            authorCommMap.set(row.user_id, existing);
          }
        }
      }

      return (posts || []).map((post: any) => ({
        ...post,
        profiles: profileMap.get(post.user_id) || null,
        images: post.post_images || [],
        likes_count: post.post_likes?.length || 0,
        comments_count: post.post_comments?.length || 0,
        user_has_liked: user ? post.post_likes?.some((l: any) => l.user_id === user.id) : false,
        user_has_bookmarked: saved.has(post.id),
        user_is_following: followingSet.has(post.user_id),
        mutual_communities: authorCommMap.get(post.user_id) || [],
      }));
    },
    getNextPageParam: (lastPage, allPages) => {
      return lastPage.length === PAGE_SIZE ? allPages.length : undefined;
    },
    initialPageParam: 0,
  });

  const createPost = useMutation({
    mutationFn: async ({ content, location, tags, imageFiles, communityId, road }: {
      content: string;
      location?: string;
      tags?: string[];
      imageFiles?: File[];
      communityId?: string;
      /** A road update: the place, status and conditions (the content is the note). */
      road?: { place: string; status: string; flags: string[] };
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: post, error } = await (supabase as any)
        .from("community_posts")
        .insert({
          user_id: user.id,
          content,
          location: location || null,
          tags: tags || [],
          community_id: communityId || null,
          ...(road ? { post_type: "road_update", road_place: road.place, road_status: road.status, road_flags: road.flags } : {}),
        })
        .select()
        .single();

      if (error) throw error;
      track("post_published", { club: !!communityId, road: !!road });

      if (imageFiles?.length) await uploadPostImages(user.id, post.id, imageFiles);

      return post;
    },
    onSuccess: (_post, vars) => {
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
      if (vars.road) toast({ title: "Road update posted", description: "Riders behind you can see it now." });
      else toast({ title: "Post created!", description: "Your travel experience has been shared." });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return { postsQuery, createPost };
}

export function usePostInteractions() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const toggleLike = useMutation({
    mutationFn: async ({ postId, liked }: { postId: string; liked: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      if (liked) {
        await (supabase as any).from("post_likes").delete().match({ post_id: postId, user_id: user.id });
      } else {
        await (supabase as any).from("post_likes").insert({ post_id: postId, user_id: user.id });
      }
    },
    onMutate: async ({ postId, liked }) => {
      await queryClient.cancelQueries({ queryKey: ["community-posts"] });
      const snapshots = queryClient.getQueriesData({ queryKey: ["community-posts"] });
      queryClient.setQueriesData({ queryKey: ["community-posts"] }, (old: any) => {
        if (!old) return old;
        const patchPost = (p: any) => p.id !== postId ? p : {
          ...p,
          user_has_liked: !liked,
          likes_count: Math.max(0, (p.likes_count || 0) + (liked ? -1 : 1)),
        };
        if (old.pages) return { ...old, pages: old.pages.map((page: any[]) => page.map(patchPost)) };
        if (Array.isArray(old)) return old.map(patchPost);
        return old;
      });
      return { snapshots };
    },
    onError: (_e, _v, ctx: any) => {
      ctx?.snapshots?.forEach(([key, data]: any) => queryClient.setQueryData(key, data));
    },
    // Realtime channel will reconcile; no invalidate needed here.
  });

  const toggleBookmark = useMutation({
    mutationFn: async ({ postId, bookmarked }: { postId: string; bookmarked: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      if (bookmarked) {
        await (supabase as any).from("post_bookmarks").delete().match({ post_id: postId, user_id: user.id });
      } else {
        await (supabase as any).from("post_bookmarks").insert({ post_id: postId, user_id: user.id });
      }
    },
    onMutate: async ({ postId, bookmarked }) => {
      await queryClient.cancelQueries({ queryKey: ["community-posts"] });
      const snapshots = queryClient.getQueriesData({ queryKey: ["community-posts"] });
      queryClient.setQueriesData({ queryKey: ["community-posts"] }, (old: any) => {
        if (!old) return old;
        const patchPost = (p: any) => p.id === postId ? { ...p, user_has_bookmarked: !bookmarked } : p;
        if (old.pages) return { ...old, pages: old.pages.map((page: any[]) => page.map(patchPost)) };
        if (Array.isArray(old)) return old.map(patchPost);
        return old;
      });
      return { snapshots };
    },
    onError: (_e, _v, ctx: any) => {
      ctx?.snapshots?.forEach(([key, data]: any) => queryClient.setQueryData(key, data));
    },
  });

  const addComment = useMutation({
    mutationFn: async ({ postId, content, parentId }: { postId: string; content: string; parentId?: string | null }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await (supabase as any).from("post_comments").insert({
        post_id: postId, user_id: user.id, content, parent_id: parentId ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
      queryClient.invalidateQueries({ queryKey: ["post-comments"] });
    },
  });

  // Your own comment; replies to it go with it (ON DELETE CASCADE). RLS only
  // lets the author delete, so a zero-row delete means it wasn't yours or is gone.
  const deleteComment = useMutation({
    mutationFn: async (commentId: string) => {
      const { data, error } = await (supabase as any).from("post_comments").delete().eq("id", commentId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("not-deleted");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
      queryClient.invalidateQueries({ queryKey: ["post-comments"] });
    },
  });

  return { toggleLike, toggleBookmark, addComment, deleteComment };
}

/** Everywhere a post shows: the feeds and single post, Your posts on /me, Saved. */
const POST_LIST_KEYS = [["community-posts"], ["my-posts"], ["me-saved-posts"]];

/**
 * Your own post (R1.18): edit its words, or delete it. RLS only lets the
 * author do either, so a zero-row result means it wasn't yours or is gone.
 * Deleting takes its photos, likes, comments and saves with it (ON DELETE
 * CASCADE); the photo files go from storage first, best effort.
 */
export function useOwnPost() {
  const queryClient = useQueryClient();
  const refresh = () => POST_LIST_KEYS.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));

  const editPost = useMutation({
    mutationFn: async ({ postId, content, location }: { postId: string; content: string; location: string | null }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("community_posts")
        .update({ content, location })
        .eq("id", postId)
        .select("id, content, location, updated_at");
      if (error) throw error;
      if (!data?.length) throw new Error("not-updated");
      return data[0] as { id: string; content: string; location: string | null; updated_at: string };
    },
    onSuccess: refresh,
  });

  const deletePost = useMutation({
    mutationFn: async ({ postId, imageUrls = [] }: { postId: string; imageUrls?: string[] }) => {
      const paths = imageUrls.map(postImagePath).filter((p): p is string => !!p);
      if (paths.length) {
        try {
          await supabase.storage.from("community-images").remove(paths);
        } catch {
          // The post still goes; a stray file is harmless.
        }
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).from("community_posts").delete().eq("id", postId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("not-deleted");
    },
    onSuccess: refresh,
  });

  return { editPost, deletePost };
}


export function usePostComments(postId: string) {
  const { limit, limitRef, loadEarlier } = useThreadLimit(postId);
  const query = useQuery({
    queryKey: ["post-comments", postId],
    queryFn: async () => {
      // Newest first, so a long thread keeps its latest comments. A reply
      // whose parent is older than the page shows at the top level.
      const { data, error } = await (supabase as any)
        .from("post_comments")
        .select("*")
        .eq("post_id", postId)
        .order("created_at", { ascending: false })
        .limit(limitRef.current);
      if (error) throw error;
      const comments = chronological<any>(data);

      const userIds = [...new Set(comments.map((c: any) => c.user_id))] as string[];
      const { data: profiles } = userIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", userIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      return comments.map((c: any) => ({
        ...c,
        profiles: profileMap.get(c.user_id) || null,
      }));
    },
    enabled: !!postId,
  });
  useRefetchOnGrow(limit, query.refetch);
  return {
    ...query,
    hasEarlier: mayHaveEarlier(query.data?.length ?? 0, limit),
    loadingEarlier: query.isFetching && !query.isLoading,
    loadEarlier,
  };
}

export function useCommunityStats() {
  return useQuery({
    queryKey: ["community-stats"],
    queryFn: async () => {
      const [posts, profiles, groupTrips, images] = await Promise.all([
        (supabase as any).from("community_posts").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        (supabase as any).from("group_trips").select("id", { count: "exact", head: true }),
        (supabase as any).from("post_images").select("id", { count: "exact", head: true }),
      ]);
      return {
        travelers: profiles.count || 0,
        groupTrips: groupTrips.count || 0,
        photos: images.count || 0,
        posts: posts.count || 0,
      };
    },
  });
}

export function useGroupTrips() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const tripsQuery = useQuery({
    queryKey: ["group-trips"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("group_trips")
        .select("*, group_trip_participants(user_id)")
        .order("created_at", { ascending: false });
      if (error) throw error;

      const organizerIds = [...new Set((data || []).map((t: any) => t.organizer_id))] as string[];
      const { data: profiles } = organizerIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", organizerIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      return (data || []).map((trip: any) => ({
        ...trip,
        participants_count: trip.group_trip_participants?.length || 0,
        organizer: profileMap.get(trip.organizer_id) || null,
      }));
    },
  });

  const joinTrip = useMutation({
    mutationFn: async (tripId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { error } = await (supabase as any).from("group_trip_participants").insert({ trip_id: tripId, user_id: user.id });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["group-trips"] });
      toast({ title: "Joined!", description: "You've joined the group trip." });
    },
  });

  return { tripsQuery, joinTrip };
}

export function useUserFollows() {
  const queryClient = useQueryClient();

  const toggleFollow = useMutation({
    mutationFn: async ({ targetUserId, isFollowing }: { targetUserId: string; isFollowing: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      if (isFollowing) {
        await (supabase as any).from("user_follows").delete().match({ follower_id: user.id, following_id: targetUserId });
      } else {
        await (supabase as any).from("user_follows").insert({ follower_id: user.id, following_id: targetUserId });
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["community-posts"] }),
  });

  return { toggleFollow };
}
