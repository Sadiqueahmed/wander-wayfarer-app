import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { chronological, mayHaveEarlier } from "@/lib/threadPage";
import { useRefetchOnGrow, useThreadLimit } from "@/hooks/useThreadLimit";

export interface TripChatMessage {
  id: string;
  trip_invite_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender?: { full_name: string | null; avatar_url: string | null };
}

export function useTripInviteChat(tripInviteId: string | null) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [realtimeMessages, setRealtimeMessages] = useState<TripChatMessage[]>([]);
  const { limit, limitRef, loadEarlier } = useThreadLimit(tripInviteId);

  // Fetch existing messages
  const messagesQuery = useQuery({
    queryKey: ["trip-invite-messages", tripInviteId],
    queryFn: async () => {
      if (!tripInviteId) return [];
      const { data, error } = await (supabase as any)
        .from("trip_invite_messages")
        .select("*")
        .eq("trip_invite_id", tripInviteId)
        // Newest first, so a long chat keeps its latest messages.
        .order("created_at", { ascending: false })
        .limit(limitRef.current);
      if (error) throw error;
      const rows = chronological<any>(data);

      // Enrich with profiles
      const senderIds = [...new Set(rows.map((m: any) => m.sender_id))] as string[];
      const { data: profiles } = senderIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", senderIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      return rows.map((m: any) => ({
        ...m,
        sender: profileMap.get(m.sender_id) || null,
      })) as TripChatMessage[];
    },
    enabled: !!tripInviteId,
  });
  useRefetchOnGrow(limit, messagesQuery.refetch);

  // A refetch (e.g. after a block or a removal) already holds every message
  // the reader may see, so drop the live copies rather than keep stale ones.
  useEffect(() => {
    setRealtimeMessages([]);
  }, [messagesQuery.dataUpdatedAt]);

  // Subscribe to realtime inserts
  useEffect(() => {
    if (!tripInviteId) return;
    setRealtimeMessages([]);

    const channel = supabase
      .channel(`trip-chat-${tripInviteId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "trip_invite_messages",
          filter: `trip_invite_id=eq.${tripInviteId}`,
        },
        async (payload: any) => {
          const msg = payload.new as TripChatMessage;
          // Fetch sender profile
          const { data: profiles } = await supabase
            .from("profiles")
            .select("user_id, full_name, avatar_url")
            .eq("user_id", msg.sender_id)
            .limit(1);
          const sender = profiles?.[0] || null;

          setRealtimeMessages((prev) => {
            // Avoid duplicates
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, { ...msg, sender }];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tripInviteId]);

  // Combine fetched + realtime messages, deduplicated
  const allMessages = useCallback(() => {
    const fetched = messagesQuery.data || [];
    const fetchedIds = new Set(fetched.map((m) => m.id));
    const newRealtime = realtimeMessages.filter((m) => !fetchedIds.has(m.id));
    return [...fetched, ...newRealtime];
  }, [messagesQuery.data, realtimeMessages]);

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      if (!tripInviteId) throw new Error("No invite selected");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await (supabase as any)
        .from("trip_invite_messages")
        .insert({
          trip_invite_id: tripInviteId,
          sender_id: user.id,
          content,
        });
      if (error) throw error;
    },
    onError: (err: any) => {
      toast({ title: "Error sending message", description: err.message, variant: "destructive" });
    },
  });

  return {
    messages: allMessages(),
    isLoading: messagesQuery.isLoading,
    sendMessage,
    hasEarlier: mayHaveEarlier(messagesQuery.data?.length ?? 0, limit),
    loadingEarlier: messagesQuery.isFetching && !messagesQuery.isLoading,
    loadEarlier,
  };
}
