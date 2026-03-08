import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface Guide {
  id: string;
  author_id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  cover_image: string | null;
  category: string;
  tags: string[];
  state: string | null;
  difficulty: string | null;
  read_time_min: number;
  is_featured: boolean;
  is_published: boolean;
  author_badge: string | null;
  route_data: any;
  destination_preload: string | null;
  views_count: number;
  likes_count: number;
  rating: number;
  source_diary_id: string | null;
  created_at: string;
  updated_at: string;
  author?: { full_name: string | null; avatar_url: string | null; is_verified: boolean };
  user_has_liked?: boolean;
}

export function useGuides(category?: string, state?: string, search?: string) {
  return useQuery({
    queryKey: ["guides", category, state, search],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();

      let query = (supabase as any)
        .from("guides")
        .select("*")
        .eq("is_published", true)
        .order("is_featured", { ascending: false })
        .order("views_count", { ascending: false });

      if (category && category !== "all") {
        query = query.eq("category", category);
      }
      if (state) {
        query = query.eq("state", state);
      }
      if (search) {
        query = query.ilike("title", `%${search}%`);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Fetch author profiles
      const authorIds = [...new Set((data || []).map((g: any) => g.author_id))] as string[];
      const { data: profiles } = authorIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url, is_verified").in("user_id", authorIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      // Fetch user likes if logged in
      let likedSet = new Set<string>();
      if (user) {
        const guideIds = (data || []).map((g: any) => g.id);
        if (guideIds.length) {
          const { data: likes } = await (supabase as any)
            .from("guide_likes")
            .select("guide_id")
            .eq("user_id", user.id)
            .in("guide_id", guideIds);
          likedSet = new Set((likes || []).map((l: any) => l.guide_id));
        }
      }

      return (data || []).map((g: any) => ({
        ...g,
        tags: g.tags || [],
        author: profileMap.get(g.author_id) || null,
        user_has_liked: likedSet.has(g.id),
      })) as Guide[];
    },
  });
}

export function useGuideInteractions() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const toggleLike = useMutation({
    mutationFn: async ({ guideId, liked }: { guideId: string; liked: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      if (liked) {
        await (supabase as any).from("guide_likes").delete().match({ guide_id: guideId, user_id: user.id });
      } else {
        await (supabase as any).from("guide_likes").insert({ guide_id: guideId, user_id: user.id });
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["guides"] }),
  });

  const incrementViews = useMutation({
    mutationFn: async (guideId: string) => {
      await (supabase as any).rpc("increment_guide_views", { guide_id: guideId }).catch(() => {
        // Fallback: direct update
        (supabase as any).from("guides").update({ views_count: 0 }).eq("id", guideId); // noop fallback
      });
    },
  });

  return { toggleLike, incrementViews };
}

export function useGuideStats() {
  return useQuery({
    queryKey: ["guide-stats"],
    queryFn: async () => {
      const [guides, authors] = await Promise.all([
        (supabase as any).from("guides").select("id", { count: "exact", head: true }).eq("is_published", true),
        (supabase as any).from("guides").select("author_id").eq("is_published", true),
      ]);
      const uniqueAuthors = new Set((authors.data || []).map((a: any) => a.author_id));
      const totalViews = 0; // Would need an aggregate
      return {
        guides: guides.count || 0,
        authors: uniqueAuthors.size,
      };
    },
  });
}
