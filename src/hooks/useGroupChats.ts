import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { profilesFor } from "@/hooks/useDirectMessages";
import { cleanGroupTitle } from "@/lib/messages";

/** Group chats (R3.1): members, and the create/rename/add/remove/leave calls. */

export interface ChatMember {
  user_id: string;
  role: "admin" | "member";
  joined_at: string;
  full_name: string | null;
  avatar_url: string | null;
  is_verified: boolean;
}

/** Admins first, then by name. */
export const sortMembers = (members: ChatMember[]) =>
  [...members].sort(
    (a, b) =>
      (a.role === "admin" ? 0 : 1) - (b.role === "admin" ? 0 : 1) ||
      (a.full_name || "").localeCompare(b.full_name || ""),
  );

export function useChatMembers(conversationId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["chat-members", conversationId],
    enabled: !!conversationId && enabled,
    queryFn: async (): Promise<ChatMember[]> => {
      const { data, error } = await (supabase as any)
        .from("conversation_members")
        .select("user_id, role, joined_at")
        .eq("conversation_id", conversationId!);
      if (error) throw error;
      const rows = (data || []) as Pick<ChatMember, "user_id" | "role" | "joined_at">[];
      const profiles = await profilesFor(rows.map((r) => r.user_id));
      return sortMembers(
        rows.map((r) => {
          const p = profiles.get(r.user_id);
          return {
            ...r,
            full_name: p?.full_name ?? null,
            avatar_url: p?.avatar_url ?? null,
            is_verified: !!p?.is_verified,
          };
        }),
      );
    },
  });
}

/** Names for people who wrote in a group but have since left it. */
export function useProfilesById(ids: string[]) {
  const key = [...new Set(ids)].sort();
  return useQuery({
    queryKey: ["profiles-by-id", key.join(",")],
    enabled: key.length > 0,
    staleTime: 5 * 60_000,
    queryFn: () => profilesFor(key),
  });
}

function useGroupMutation<V, R = void>(run: (v: V) => Promise<R>, chatOf: (v: V, r: R) => string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (r, v) => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      const id = chatOf(v, r);
      if (id) queryClient.invalidateQueries({ queryKey: ["chat-members", id] });
    },
  });
}

const call = async <T,>(fn: string, args: Record<string, unknown>): Promise<T> => {
  const { data, error } = await (supabase as any).rpc(fn, args);
  if (error) throw error;
  return data as T;
};

export const useCreateGroup = () =>
  useGroupMutation(
    (v: { title: string; members: string[] }) =>
      call<string>("create_group_chat", { p_title: cleanGroupTitle(v.title), p_members: v.members }),
    (_v, id) => id,
  );

export const useRenameGroup = () =>
  useGroupMutation(
    (v: { conversationId: string; title: string }) =>
      call<void>("rename_group_chat", { p_conversation: v.conversationId, p_title: cleanGroupTitle(v.title) }),
    (v) => v.conversationId,
  );

export const useAddGroupMembers = () =>
  useGroupMutation(
    (v: { conversationId: string; members: string[] }) =>
      call<number>("add_group_members", { p_conversation: v.conversationId, p_members: v.members }),
    (v) => v.conversationId,
  );

export const useRemoveGroupMember = () =>
  useGroupMutation(
    (v: { conversationId: string; userId: string }) =>
      call<void>("remove_group_member", { p_conversation: v.conversationId, p_user: v.userId }),
    (v) => v.conversationId,
  );

export const useLeaveGroup = () =>
  useGroupMutation(
    (v: { conversationId: string }) => call<void>("leave_group_chat", { p_conversation: v.conversationId }),
    (v) => v.conversationId,
  );
