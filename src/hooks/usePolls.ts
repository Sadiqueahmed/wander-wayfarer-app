import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface PollOption {
  id: string;
  label: string;
  display_order: number;
  votes: number;
}
export interface PollData {
  id: string;
  post_id: string;
  question: string;
  expires_at: string | null;
  options: PollOption[];
  total_votes: number;
  my_vote_option_id: string | null;
}

export function usePostPoll(postId: string) {
  const queryClient = useQueryClient();

  const pollQuery = useQuery({
    queryKey: ["post-poll", postId],
    queryFn: async (): Promise<PollData | null> => {
      const { data: { user } } = await supabase.auth.getUser();
      const { data: poll } = await (supabase as any)
        .from("post_polls")
        .select("*")
        .eq("post_id", postId)
        .maybeSingle();
      if (!poll) return null;
      const { data: options } = await (supabase as any)
        .from("post_poll_options")
        .select("*")
        .eq("poll_id", poll.id)
        .order("display_order");
      const { data: votes } = await (supabase as any)
        .from("post_poll_votes")
        .select("option_id, user_id")
        .eq("poll_id", poll.id);
      const counts: Record<string, number> = {};
      let myVote: string | null = null;
      for (const v of votes || []) {
        counts[v.option_id] = (counts[v.option_id] || 0) + 1;
        if (user && v.user_id === user.id) myVote = v.option_id;
      }
      return {
        id: poll.id,
        post_id: poll.post_id,
        question: poll.question,
        expires_at: poll.expires_at,
        options: (options || []).map((o: any) => ({ ...o, votes: counts[o.id] || 0 })),
        total_votes: votes?.length || 0,
        my_vote_option_id: myVote,
      };
    },
    enabled: !!postId,
  });

  const vote = useMutation({
    mutationFn: async ({ pollId, optionId }: { pollId: string; optionId: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      await (supabase as any)
        .from("post_poll_votes")
        .upsert({ poll_id: pollId, option_id: optionId, user_id: user.id }, { onConflict: "poll_id,user_id" });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["post-poll", postId] }),
  });

  return { pollQuery, vote };
}

export async function createPollForPost(postId: string, question: string, options: string[]) {
  const { data: poll, error } = await (supabase as any)
    .from("post_polls")
    .insert({ post_id: postId, question })
    .select()
    .single();
  if (error) throw error;
  const rows = options.filter((o) => o.trim()).map((label, i) => ({
    poll_id: poll.id,
    label: label.trim(),
    display_order: i,
  }));
  if (rows.length) {
    await (supabase as any).from("post_poll_options").insert(rows);
  }
  return poll;
}
