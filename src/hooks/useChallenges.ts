import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface Challenge {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  icon: string;
  goal_type: string;
  goal_target: number;
  reward: string | null;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
  participant_count: number;
  joined: boolean;
  progress: number;
  completed: boolean;
}

async function countProgress(userId: string, goalType: string, since: string) {
  if (goalType === "photos") {
    const { data: myPosts } = await (supabase as any)
      .from("community_posts")
      .select("id")
      .eq("user_id", userId)
      .gte("created_at", since);
    const ids = (myPosts || []).map((p: any) => p.id);
    if (!ids.length) return 0;
    const { count } = await (supabase as any)
      .from("post_images")
      .select("id", { count: "exact", head: true })
      .in("post_id", ids);
    return count || 0;
  }

  const table = goalType === "comments" ? "post_comments" : "community_posts";
  const { count } = await (supabase as any)
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  return count || 0;
}

export function useChallenges() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const challengesQuery = useQuery({
    queryKey: ["challenges"],
    queryFn: async (): Promise<Challenge[]> => {
      const { data: { user } } = await supabase.auth.getUser();

      const { data: challenges, error } = await (supabase as any)
        .from("challenges")
        .select("*")
        .eq("is_active", true)
        .order("ends_at", { ascending: true });
      if (error) throw error;

      const { data: participants } = await (supabase as any)
        .from("challenge_participants")
        .select("challenge_id, user_id, progress, completed_at");

      const rows: Challenge[] = [];
      for (const c of challenges || []) {
        const forThis = (participants || []).filter((p: any) => p.challenge_id === c.id);
        const mine = user ? forThis.find((p: any) => p.user_id === user.id) : null;

        let progress = mine?.progress ?? 0;
        let completed = !!mine?.completed_at;

        if (user && mine) {
          const live = await countProgress(user.id, c.goal_type, c.starts_at);
          const capped = Math.min(live, c.goal_target);
          if (capped !== mine.progress || (capped >= c.goal_target && !completed)) {
            await (supabase as any)
              .from("challenge_participants")
              .update({
                progress: capped,
                completed_at: capped >= c.goal_target ? (mine.completed_at || new Date().toISOString()) : null,
              })
              .eq("challenge_id", c.id)
              .eq("user_id", user.id);
          }
          progress = capped;
          completed = capped >= c.goal_target;
        }

        rows.push({
          ...c,
          participant_count: forThis.length,
          joined: !!mine,
          progress,
          completed,
        });
      }
      return rows;
    },
  });

  const joinChallenge = useMutation({
    mutationFn: async (challengeId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in to join challenges");
      const { error } = await (supabase as any)
        .from("challenge_participants")
        .insert({ challenge_id: challengeId, user_id: user.id });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["challenges"] });
      toast({ title: "Challenge accepted!", description: "Your progress updates as you post." });
    },
    onError: (err: any) => toast({ title: "Could not join", description: err.message, variant: "destructive" }),
  });

  const leaveChallenge = useMutation({
    mutationFn: async (challengeId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      await (supabase as any)
        .from("challenge_participants")
        .delete()
        .match({ challenge_id: challengeId, user_id: user.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["challenges"] });
      toast({ title: "Left challenge" });
    },
  });

  return { challengesQuery, joinChallenge, leaveChallenge };
}

export function useChallengeLeaderboard(challengeId: string | null) {
  return useQuery({
    queryKey: ["challenge-leaderboard", challengeId],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("challenge_participants")
        .select("user_id, progress, completed_at")
        .eq("challenge_id", challengeId)
        .order("progress", { ascending: false })
        .limit(10);

      const ids = (data || []).map((r: any) => r.user_id);
      const { data: profiles } = ids.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", ids)
        : { data: [] };
      const map = new Map((profiles || []).map((p) => [p.user_id, p]));
      return (data || []).map((r: any) => ({ ...r, profile: map.get(r.user_id) || null }));
    },
    enabled: !!challengeId,
  });
}
