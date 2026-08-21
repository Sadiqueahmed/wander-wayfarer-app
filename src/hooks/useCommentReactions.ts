import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const COMMENT_REACTIONS: { type: string; emoji: string; label: string }[] = [
  { type: "heart", emoji: "❤️", label: "Love" },
  { type: "fire", emoji: "🔥", label: "Fire" },
  { type: "laugh", emoji: "😂", label: "Haha" },
  { type: "pray", emoji: "🙏", label: "Thanks" },
];

export function useCommentReactions(postId: string) {
  const queryClient = useQueryClient();

  const reactionsQuery = useQuery({
    queryKey: ["comment-reactions", postId],
    queryFn: async () => {
      const { data: comments } = await (supabase as any)
        .from("post_comments")
        .select("id")
        .eq("post_id", postId);
      const ids = (comments || []).map((c: any) => c.id);
      if (!ids.length) return { byComment: {} as Record<string, Record<string, number>>, mine: {} as Record<string, string> };

      const { data: { user } } = await supabase.auth.getUser();
      const { data: rows } = await (supabase as any)
        .from("comment_reactions")
        .select("comment_id, user_id, reaction_type")
        .in("comment_id", ids);

      const byComment: Record<string, Record<string, number>> = {};
      const mine: Record<string, string> = {};
      for (const r of rows || []) {
        byComment[r.comment_id] = byComment[r.comment_id] || {};
        byComment[r.comment_id][r.reaction_type] = (byComment[r.comment_id][r.reaction_type] || 0) + 1;
        if (user && r.user_id === user.id) mine[r.comment_id] = r.reaction_type;
      }
      return { byComment, mine };
    },
    enabled: !!postId,
  });

  const react = useMutation({
    mutationFn: async ({ commentId, type }: { commentId: string; type: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const current = reactionsQuery.data?.mine?.[commentId];
      if (current === type) {
        await (supabase as any).from("comment_reactions").delete().match({ comment_id: commentId, user_id: user.id });
        return;
      }
      await (supabase as any)
        .from("comment_reactions")
        .upsert({ comment_id: commentId, user_id: user.id, reaction_type: type }, { onConflict: "comment_id,user_id" });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["comment-reactions", postId] }),
  });

  return { reactionsQuery, react };
}
