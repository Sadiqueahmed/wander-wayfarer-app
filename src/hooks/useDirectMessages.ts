import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect } from "react";

export interface Conversation {
  id: string;
  participant_1: string;
  participant_2: string;
  last_message_at: string;
  created_at: string;
  other_user: {
    user_id: string;
    full_name: string | null;
    avatar_url: string | null;
    is_verified: boolean;
  } | null;
  last_message?: string | null;
  unread_count: number;
}

export interface DirectMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

export function useConversations(userId?: string | null) {
  const queryClient = useQueryClient();

  const conversationsQuery = useQuery({
    queryKey: ["conversations", userId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("conversations")
        .select("*")
        .or(`participant_1.eq.${userId},participant_2.eq.${userId}`)
        .order("last_message_at", { ascending: false });
      if (error) throw error;

      const otherIds = (data || []).map((c: any) =>
        c.participant_1 === userId ? c.participant_2 : c.participant_1
      );

      const { data: profiles } = otherIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url, is_verified").in("user_id", otherIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      // Get last message and unread count per conversation
      const convIds = (data || []).map((c: any) => c.id);
      const { data: lastMsgs } = convIds.length
        ? await (supabase as any)
            .from("direct_messages")
            .select("conversation_id, content, created_at, sender_id, is_read")
            .in("conversation_id", convIds)
            .order("created_at", { ascending: false })
        : { data: [] };

      const lastMsgMap = new Map<string, string>();
      const unreadMap = new Map<string, number>();
      for (const msg of (lastMsgs || [])) {
        if (!lastMsgMap.has(msg.conversation_id)) {
          lastMsgMap.set(msg.conversation_id, msg.content);
        }
        if (msg.sender_id !== userId && !msg.is_read) {
          unreadMap.set(msg.conversation_id, (unreadMap.get(msg.conversation_id) || 0) + 1);
        }
      }

      return (data || []).map((c: any) => {
        const otherId = c.participant_1 === userId ? c.participant_2 : c.participant_1;
        return {
          ...c,
          other_user: profileMap.get(otherId) || null,
          last_message: lastMsgMap.get(c.id) || null,
          unread_count: unreadMap.get(c.id) || 0,
        } as Conversation;
      });
    },
    enabled: !!userId,
  });

  const totalUnread = (conversationsQuery.data || []).reduce((sum, c) => sum + c.unread_count, 0);

  return { conversationsQuery, totalUnread };
}

export function useDirectMessages(conversationId: string | null, userId?: string | null) {
  const queryClient = useQueryClient();

  const messagesQuery = useQuery({
    queryKey: ["direct-messages", conversationId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("direct_messages")
        .select("*")
        .eq("conversation_id", conversationId!)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data || []) as DirectMessage[];
    },
    enabled: !!conversationId,
  });

  // Realtime subscription — cache patching instead of full refetch
  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase
      .channel(`dm-${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "direct_messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const newMsg = payload.new as unknown as DirectMessage;
          // Append to the end of the message list (chronological order)
          queryClient.setQueryData<DirectMessage[]>(
            ["direct-messages", conversationId],
            (old) => {
              if (!old) return [newMsg];
              // Dedup by id
              if (old.some((m) => m.id === newMsg.id)) return old;
              return [...old, newMsg];
            },
          );
          // Update conversation list — bump last message and unread count
          queryClient.setQueryData<Conversation[]>(
            ["conversations", userId],
            (old) => {
              if (!old) return old;
              return old.map((c) => {
                if (c.id !== conversationId) return c;
                return {
                  ...c,
                  last_message: newMsg.content,
                  last_message_at: newMsg.created_at,
                  unread_count:
                    newMsg.sender_id !== userId
                      ? c.unread_count + 1
                      : c.unread_count,
                };
              });
            },
          );
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "direct_messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const updated = payload.new as unknown as DirectMessage;
          queryClient.setQueryData<DirectMessage[]>(
            ["direct-messages", conversationId],
            (old) => {
              if (!old) return old;
              return old.map((m) => (m.id === updated.id ? { ...m, ...updated } : m));
            },
          );
          // Recompute unread on conversation
          queryClient.setQueryData<Conversation[]>(
            ["conversations", userId],
            (old) => {
              if (!old) return old;
              return old.map((c) => {
                if (c.id !== conversationId) return c;
                // Mark-read happened, decrement if applicable
                if (updated.is_read && updated.sender_id !== userId) {
                  return { ...c, unread_count: Math.max(0, c.unread_count - 1) };
                }
                return c;
              });
            },
          );
        },
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [conversationId, userId, queryClient]);

  // Mark messages as read when viewing
  useEffect(() => {
    if (!conversationId || !userId) return;
    (supabase as any)
      .from("direct_messages")
      .update({ is_read: true })
      .eq("conversation_id", conversationId)
      .neq("sender_id", userId)
      .eq("is_read", false)
      .then(() => {
        // Zero out unread locally (no full refetch needed)
        queryClient.setQueryData<Conversation[]>(
          ["conversations", userId],
          (old) => {
            if (!old) return old;
            return old.map((c) =>
              c.id === conversationId ? { ...c, unread_count: 0 } : c,
            );
          },
        );
      });
  }, [conversationId, userId, messagesQuery.data, queryClient]);

  // Optimistic send with rollback
  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      const trimmed = content.trim().slice(0, 2000);
      if (!trimmed || !conversationId || !userId) throw new Error("Invalid");

      const { data, error } = await (supabase as any)
        .from("direct_messages")
        .insert({ conversation_id: conversationId, sender_id: userId, content: trimmed })
        .select("*")
        .single();
      if (error) throw error;

      // Update last_message_at
      await (supabase as any)
        .from("conversations")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", conversationId);

      return data as DirectMessage;
    },
    onMutate: async (content: string) => {
      // Optimistic update: immediately show the message in the list
      const trimmed = content.trim().slice(0, 2000);
      const optimistic: DirectMessage = {
        id: `optimistic-${Date.now()}`,
        conversation_id: conversationId!,
        sender_id: userId!,
        content: trimmed,
        is_read: false,
        created_at: new Date().toISOString(),
      };

      await queryClient.cancelQueries({ queryKey: ["direct-messages", conversationId] });
      const previous = queryClient.getQueryData<DirectMessage[]>(["direct-messages", conversationId]);

      queryClient.setQueryData<DirectMessage[]>(
        ["direct-messages", conversationId],
        (old) => [...(old || []), optimistic],
      );

      return { previous };
    },
    onError: (_err, _content, context) => {
      // Rollback on failure
      if (context?.previous) {
        queryClient.setQueryData(["direct-messages", conversationId], context.previous);
      }
    },
    onSettled: () => {
      // Realtime will patch the final server row in, but ensure we clean up
      // any optimistic duplication.
      queryClient.invalidateQueries({ queryKey: ["direct-messages", conversationId] });
    },
  });

  return { messagesQuery, sendMessage };
}

export function useGetOrCreateConversation(userId?: string | null) {
  const queryClient = useQueryClient();

  const getOrCreate = useMutation({
    mutationFn: async (otherUserId: string) => {
      if (!userId) throw new Error("Not authenticated");

      // Normalize ordering
      const [p1, p2] = [userId, otherUserId].sort();

      // Check existing
      const { data: existing } = await (supabase as any)
        .from("conversations")
        .select("id")
        .eq("participant_1", p1)
        .eq("participant_2", p2)
        .maybeSingle();

      if (existing) return existing.id as string;

      // Create new
      const { data, error } = await (supabase as any)
        .from("conversations")
        .insert({ participant_1: p1, participant_2: p2 })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });

  return getOrCreate;
}
