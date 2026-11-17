/** Report and block (P6.5). The database enforces the rules; these hooks call it and refresh what changes. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { ReportReason, ReportTarget } from "@/lib/moderation";

export const moderationKeys = {
  blocks: (uid: string | undefined) => ["blocks", uid] as const,
};

export interface BlockedPerson {
  blocked_id: string;
  created_at: string;
  full_name: string | null;
  avatar_url: string | null;
}

/** People I've blocked, newest first, with their names. */
export function useBlocks() {
  const { user } = useAuth();
  return useQuery({
    queryKey: moderationKeys.blocks(user?.id),
    enabled: !!user,
    queryFn: async (): Promise<BlockedPerson[]> => {
      const { data, error } = await supabase
        .from("user_blocks")
        .select("blocked_id, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const ids = (data ?? []).map((b) => b.blocked_id);
      if (!ids.length) return [];
      const { data: people } = await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", ids);
      const byId = new Map((people ?? []).map((p) => [p.user_id, p]));
      return (data ?? []).map((b) => ({
        ...b,
        full_name: byId.get(b.blocked_id)?.full_name ?? null,
        avatar_url: byId.get(b.blocked_id)?.avatar_url ?? null,
      }));
    },
  });
}

/** Whether I've blocked this person (false while loading or signed out). */
export function useIsBlocked(userId: string | undefined | null) {
  const { data } = useBlocks();
  return !!userId && !!data?.some((b) => b.blocked_id === userId);
}

/** Everything a block can hide or end: feeds, comments, stories, friends, follows, messages. */
function refreshAfterBlock(qc: ReturnType<typeof useQueryClient>) {
  for (const key of ["blocks", "community-posts", "post-comments", "stories", "friend-requests-incoming", "friends", "friendship-status", "mutual-friends", "conversations", "direct-messages", "trip-invite-messages", "club", "notifications"]) {
    qc.invalidateQueries({ queryKey: [key] });
  }
}

export function useBlockUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, block }: { userId: string; block: boolean }) => {
      if (block) {
        const { error } = await supabase.from("user_blocks").insert({ blocked_id: userId });
        // Already blocked is fine: the end state is what was asked for.
        if (error && error.code !== "23505") throw error;
      } else {
        const { error } = await supabase.from("user_blocks").delete().eq("blocked_id", userId);
        if (error) throw error;
      }
    },
    onSuccess: () => refreshAfterBlock(qc),
  });
}

export interface ReportInput {
  targetType: ReportTarget;
  targetId: string;
  reason: ReportReason;
  details?: string;
}

export function useReport() {
  return useMutation({
    mutationFn: async ({ targetType, targetId, reason, details }: ReportInput) => {
      const { error } = await supabase.from("content_reports").insert({
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details?.trim() || null,
      });
      if (error) throw error;
    },
  });
}
