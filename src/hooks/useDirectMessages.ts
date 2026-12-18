import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect } from "react";
import { chronological, mayHaveEarlier } from "@/lib/threadPage";
import { useRefetchOnGrow, useThreadLimit } from "@/hooks/useThreadLimit";
import { isGroupLike, PHOTO_TEXT } from "@/lib/messages";
import { removeChatPhoto, uploadChatPhoto } from "@/hooks/useChatPhotos";

/** "convoy": a convoy's own chat (R3.2); everyone going is in it. */
export type ChatKind = "direct" | "group" | "convoy";

export interface Conversation {
  id: string;
  /** "direct" for 1-to-1 chats (and everything before group chats existed). */
  kind: ChatKind;
  /** A group's name; null for 1-to-1 chats. */
  title: string | null;
  /** Convoy chats: the convoy (community_events id) it belongs to. */
  event_id: string | null;
  /** Groups: how many people are in it (you included). */
  member_count: number;
  /** Groups: "admin" or "member". */
  my_role: "admin" | "member" | null;
  participant_1: string | null;
  participant_2: string | null;
  last_message_at: string;
  created_at: string;
  other_user: {
    user_id: string;
    full_name: string | null;
    avatar_url: string | null;
    is_verified: boolean;
  } | null;
  last_message?: string | null;
  last_sender_id?: string | null;
  /** Groups: who wrote the last message, for "Tenzin: …". */
  last_sender_name?: string | null;
  unread_count: number;
}

export interface DirectMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
  /** R3.3: a photo in the private chat-photos bucket. */
  image_path?: string | null;
  /** While sending: the photo from the phone, shown before the upload is done. */
  local_image_url?: string;
}

/** What the composer sends: text, a photo, or both. */
export interface OutgoingMessage {
  text: string;
  photo?: File | null;
}

type InboxRow = {
  id: string;
  participant_1: string;
  participant_2: string;
  created_at: string;
  last_message_at: string;
  other_user_id: string;
  last_message: string | null;
  last_sender_id: string | null;
  unread_count: number;
};

type ChatRow = InboxRow & {
  kind: ChatKind;
  title: string | null;
  member_count: number;
  my_role: "admin" | "member" | null;
  other_user_id: string | null;
  /** Missing before the R3.2 migration. */
  event_id?: string | null;
};

/**
 * Whether the database has group chats yet (my_chats exists). Set by the last
 * inbox load; until the R3.1 migration is applied the app works as before and
 * hides "New group".
 */
let groupChatsReady = false;

/** True when PostgREST doesn't know the function yet (the migration isn't applied). */
const missingFunction = (e: { code?: string } | null) => e?.code === "PGRST202" || e?.code === "42883";

/** Names and photos for a set of user ids, as a Map. */
export async function profilesFor(ids: string[]) {
  const { data } = ids.length
    ? await supabase.from("profiles").select("user_id, full_name, avatar_url, is_verified").in("user_id", ids)
    : { data: [] };
  return new Map((data || []).map((p) => [p.user_id, p]));
}

/** The inbox, 1-to-1 and group chats (`my_chats`); falls back to `my_conversations`. */
async function loadConversations(userId: string): Promise<Conversation[]> {
  const chats = await (supabase as any).rpc("my_chats");
  if (chats.error && !missingFunction(chats.error)) throw chats.error;
  if (!chats.error && Array.isArray(chats.data)) {
    groupChatsReady = true;
    const rows = chats.data as ChatRow[];
    const ids = rows.flatMap((r) => [r.other_user_id, isGroupLike(r.kind) ? r.last_sender_id : null]);
    const profiles = await profilesFor([...new Set(ids.filter((x): x is string => !!x))]);
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      title: r.title,
      event_id: r.event_id ?? null,
      member_count: r.member_count ?? 2,
      my_role: r.my_role,
      participant_1: r.participant_1,
      participant_2: r.participant_2,
      created_at: r.created_at,
      last_message_at: r.last_message_at,
      other_user: r.other_user_id ? ((profiles.get(r.other_user_id) as Conversation["other_user"]) || null) : null,
      last_message: r.last_message,
      last_sender_id: r.last_sender_id,
      last_sender_name: r.last_sender_id ? (profiles.get(r.last_sender_id)?.full_name ?? null) : null,
      unread_count: r.unread_count ?? 0,
    }));
  }
  groupChatsReady = false;
  return loadDirectConversations(userId);
}

/** 1-to-1 chats only (`my_conversations`), before the group chats migration. */
async function loadDirectConversations(userId: string): Promise<Conversation[]> {
  const { data, error } = await (supabase as any).rpc("my_conversations");
  if (error && !missingFunction(error)) throw error;
  if (!error) {
    const rows = (data || []) as InboxRow[];
    const profiles = await profilesFor(rows.map((r) => r.other_user_id));
    return rows.map((r) => ({
      id: r.id,
      kind: "direct" as const,
      title: null,
      event_id: null,
      member_count: 2,
      my_role: null,
      participant_1: r.participant_1,
      participant_2: r.participant_2,
      created_at: r.created_at,
      last_message_at: r.last_message_at,
      other_user: (profiles.get(r.other_user_id) as Conversation["other_user"]) || null,
      last_message: r.last_message,
      last_sender_id: r.last_sender_id,
      unread_count: r.unread_count ?? 0,
    }));
  }
  return loadConversationsSlow(userId);
}

/** Before the migration: reads every message to find the last one and unread counts. */
async function loadConversationsSlow(userId: string): Promise<Conversation[]> {
  const { data, error } = await (supabase as any)
    .from("conversations")
    .select("*")
    .or(`participant_1.eq.${userId},participant_2.eq.${userId}`)
    .order("last_message_at", { ascending: false });
  if (error) throw error;

  const otherOf = (c: any) => (c.participant_1 === userId ? c.participant_2 : c.participant_1);
  const profiles = await profilesFor((data || []).map(otherOf));

  const convIds = (data || []).map((c: any) => c.id);
  const { data: msgs } = convIds.length
    ? await (supabase as any)
        .from("direct_messages")
        .select("conversation_id, content, created_at, sender_id, is_read")
        .in("conversation_id", convIds)
        .order("created_at", { ascending: false })
    : { data: [] };

  const last = new Map<string, any>();
  const unread = new Map<string, number>();
  for (const m of msgs || []) {
    if (!last.has(m.conversation_id)) last.set(m.conversation_id, m);
    if (m.sender_id !== userId && !m.is_read) unread.set(m.conversation_id, (unread.get(m.conversation_id) || 0) + 1);
  }

  return (data || [])
    .map((c: any) => {
      const lm = last.get(c.id);
      return {
        ...c,
        kind: "direct" as const,
        title: null,
        event_id: null,
        member_count: 2,
        my_role: null,
        last_message_at: lm?.created_at ?? c.last_message_at,
        other_user: profiles.get(otherOf(c)) || null,
        last_message: lm?.content ?? null,
        last_sender_id: lm?.sender_id ?? null,
        unread_count: unread.get(c.id) || 0,
      } as Conversation;
    })
    .sort((a: Conversation, b: Conversation) => b.last_message_at.localeCompare(a.last_message_at));
}

export function useConversations(userId?: string | null) {
  const queryClient = useQueryClient();

  const conversationsQuery = useQuery({
    queryKey: ["conversations", userId],
    queryFn: () => loadConversations(userId!),
    enabled: !!userId,
  });

  const totalUnread = (conversationsQuery.data || []).reduce((sum, c) => sum + c.unread_count, 0);
  const groupsReady = conversationsQuery.isSuccess && groupChatsReady;

  return { conversationsQuery, totalUnread, groupsReady };
}

/** `kind` comes from the inbox row; read marks wait until it's known. */
export function useDirectMessages(conversationId: string | null, userId?: string | null, kind?: ChatKind) {
  const queryClient = useQueryClient();
  const { limit, limitRef, loadEarlier } = useThreadLimit(conversationId);

  const messagesQuery = useQuery({
    queryKey: ["direct-messages", conversationId],
    queryFn: async () => {
      // Newest first, so a long chat keeps its latest messages.
      const { data, error } = await (supabase as any)
        .from("direct_messages")
        .select("*")
        .eq("conversation_id", conversationId!)
        .order("created_at", { ascending: false })
        .limit(limitRef.current);
      if (error) throw error;
      return chronological(data as DirectMessage[] | null);
    },
    enabled: !!conversationId,
  });
  useRefetchOnGrow(limit, messagesQuery.refetch);
  const hasEarlier = mayHaveEarlier(messagesQuery.data?.length ?? 0, limit);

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
          // Groups: the inbox line names the sender, so refetch it.
          if (isGroupLike(kind)) {
            queryClient.invalidateQueries({ queryKey: ["conversations", userId] });
            return;
          }
          // Update conversation list — bump last message and unread count
          queryClient.setQueryData<Conversation[]>(
            ["conversations", userId],
            (old) => {
              if (!old) return old;
              return old
                .map((c) => {
                if (c.id !== conversationId) return c;
                return {
                  ...c,
                  last_message: newMsg.content,
                  last_sender_id: newMsg.sender_id,
                  last_message_at: newMsg.created_at,
                  unread_count:
                    newMsg.sender_id !== userId
                      ? c.unread_count + 1
                      : c.unread_count,
                };
              })
                .sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));
            },
          );
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "direct_messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const updated = payload.new as unknown as DirectMessage;
          // Groups count unread from conversation_members.last_read_at, not is_read.
          if (isGroupLike(kind)) return;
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
  }, [conversationId, userId, kind, queryClient]);

  // Mark messages as read when viewing: 1-to-1 chats tick each message (the
  // other person sees "Seen"); groups move your last_read_at.
  useEffect(() => {
    if (!conversationId || !userId || !kind) return;
    const marking =
      isGroupLike(kind)
        ? (supabase as any).rpc("mark_chat_read", { p_conversation: conversationId })
        : (supabase as any)
            .from("direct_messages")
            .update({ is_read: true })
            .eq("conversation_id", conversationId)
            .neq("sender_id", userId)
            .eq("is_read", false);
    marking.then(() => {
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
  }, [conversationId, userId, kind, messagesQuery.data, queryClient]);

  // Optimistic send with rollback
  const sendMessage = useMutation({
    mutationFn: async ({ text, photo }: OutgoingMessage) => {
      const trimmed = text.trim().slice(0, 2000);
      if ((!trimmed && !photo) || !conversationId || !userId) throw new Error("Invalid");

      // The photo goes up first (shrunk on the phone); the message then points at it.
      const imagePath = photo ? await uploadChatPhoto(conversationId, userId, photo) : null;
      const { data, error } = await (supabase as any)
        .from("direct_messages")
        .insert({
          conversation_id: conversationId,
          sender_id: userId,
          content: trimmed || PHOTO_TEXT,
          ...(imagePath ? { image_path: imagePath } : {}),
        })
        .select("*")
        .single();
      if (error) {
        if (imagePath) void removeChatPhoto(imagePath);
        throw error;
      }
      // conversations.last_message_at is moved by a database trigger.
      return data as DirectMessage;
    },
    onMutate: async ({ text, photo }: OutgoingMessage) => {
      // Optimistic update: immediately show the message in the list
      const trimmed = text.trim().slice(0, 2000);
      const optimistic: DirectMessage = {
        id: `optimistic-${Date.now()}`,
        conversation_id: conversationId!,
        sender_id: userId!,
        content: trimmed || (photo ? PHOTO_TEXT : ""),
        is_read: false,
        created_at: new Date().toISOString(),
        local_image_url: photo ? URL.createObjectURL(photo) : undefined,
      };

      await queryClient.cancelQueries({ queryKey: ["direct-messages", conversationId] });
      const previous = queryClient.getQueryData<DirectMessage[]>(["direct-messages", conversationId]);

      queryClient.setQueryData<DirectMessage[]>(
        ["direct-messages", conversationId],
        (old) => [...(old || []), optimistic],
      );

      return { previous, localUrl: optimistic.local_image_url };
    },
    onError: (_err, _message, context) => {
      // Rollback on failure
      if (context?.previous) {
        queryClient.setQueryData(["direct-messages", conversationId], context.previous);
      }
    },
    onSettled: (_data, _err, _message, context) => {
      // Realtime will patch the final server row in, but ensure we clean up
      // any optimistic duplication.
      queryClient.invalidateQueries({ queryKey: ["direct-messages", conversationId] });
      // The server copy has its own link now; let the phone's copy go (after the swap).
      if (context?.localUrl) setTimeout(() => URL.revokeObjectURL(context.localUrl!), 30_000);
    },
  });

  return { messagesQuery, sendMessage, hasEarlier, loadEarlier };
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
