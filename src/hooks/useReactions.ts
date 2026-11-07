import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, Flame, Sparkles, HandHeart, Laugh, Zap, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export type ReactionType = "heart" | "fire" | "wow" | "pray" | "laugh" | "mind";

export const REACTION_META: Record<ReactionType, { icon: LucideIcon; label: string; color: string }> = {
  heart: { icon: Heart, label: "Love", color: "text-danger" },
  fire:  { icon: Flame, label: "Fire", color: "text-amber-600" },
  wow:   { icon: Sparkles, label: "Wow", color: "text-clay" },
  pray:  { icon: HandHeart, label: "Thanks", color: "text-primary" },
  laugh: { icon: Laugh, label: "Haha", color: "text-amber-600" },
  mind:  { icon: Zap, label: "Mind-blown", color: "text-river" },
};

export function usePostReactions(postId: string) {
  const queryClient = useQueryClient();

  const reactionsQuery = useQuery({
    queryKey: ["post-reactions", postId],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      const { data, error } = await (supabase as any)
        .from("post_reactions")
        .select("user_id, reaction_type")
        .eq("post_id", postId);
      if (error) throw error;
      const counts: Record<ReactionType, number> = { heart: 0, fire: 0, wow: 0, pray: 0, laugh: 0, mind: 0 };
      let mine: ReactionType | null = null;
      for (const r of data || []) {
        counts[r.reaction_type as ReactionType] = (counts[r.reaction_type as ReactionType] || 0) + 1;
        if (user && r.user_id === user.id) mine = r.reaction_type;
      }
      return { counts, mine, total: data?.length || 0 };
    },
    enabled: !!postId,
  });

  const setReaction = useMutation({
    mutationFn: async (type: ReactionType | null) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      if (type === null) {
        await (supabase as any).from("post_reactions").delete().match({ post_id: postId, user_id: user.id });
      } else {
        await (supabase as any)
          .from("post_reactions")
          .upsert({ post_id: postId, user_id: user.id, reaction_type: type }, { onConflict: "post_id,user_id" });
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["post-reactions", postId] }),
  });

  return { reactionsQuery, setReaction };
}
