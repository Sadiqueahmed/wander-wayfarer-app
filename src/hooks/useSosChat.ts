import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SosChatMessage {
  id: string;
  sos_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profile?: { full_name: string | null; avatar_url: string | null };
}

export function useSosChat(sosId: string | null) {
  const queryClient = useQueryClient();
  const queryKey = ["sos-chat", sosId];

  // Real-time subscription for this SOS thread
  useEffect(() => {
    if (!sosId) return;

    const channel = supabase
      .channel(`sos-chat-${sosId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "sos_chat_messages",
          filter: `sos_id=eq.${sosId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sosId, queryClient]);

  const messagesQuery = useQuery({
    queryKey,
    enabled: !!sosId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sos_chat_messages" as any)
        .select("*")
        .eq("sos_id", sosId!)
        .order("created_at", { ascending: true });
      if (error) throw error;

      const messages = (data as any[]) || [];
      const userIds = [...new Set(messages.map((m) => m.user_id))];

      if (userIds.length === 0) return [] as SosChatMessage[];

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, avatar_url")
        .in("user_id", userIds);

      const profileMap = new Map(
        (profiles || []).map((p) => [p.user_id, p])
      );

      return messages.map((m) => ({
        ...m,
        profile: profileMap.get(m.user_id),
      })) as SosChatMessage[];
    },
  });

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Must be logged in");

      const { error } = await supabase
        .from("sos_chat_messages" as any)
        .insert({ sos_id: sosId, user_id: user.id, content } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  return { messagesQuery, sendMessage };
}
