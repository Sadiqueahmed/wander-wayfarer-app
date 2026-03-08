import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface FriendRequest {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: string;
  message: string | null;
  created_at: string;
  profile?: {
    full_name: string | null;
    avatar_url: string | null;
    location: string | null;
    is_verified: boolean;
  } | null;
}

export function useFriendRequests(userId?: string | null) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Pending requests received by current user
  const incomingQuery = useQuery({
    queryKey: ["friend-requests-incoming", userId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("friend_requests")
        .select("*")
        .eq("receiver_id", userId!)
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (error) throw error;

      const senderIds = (data || []).map((r: any) => r.sender_id);
      const { data: profiles } = senderIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url, location, is_verified").in("user_id", senderIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      return (data || []).map((r: any) => ({ ...r, profile: profileMap.get(r.sender_id) || null })) as FriendRequest[];
    },
    enabled: !!userId,
  });

  // All accepted friends for a user
  const friendsQuery = useQuery({
    queryKey: ["friends", userId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("friend_requests")
        .select("*")
        .eq("status", "accepted")
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`);
      if (error) throw error;

      const friendIds = (data || []).map((r: any) =>
        r.sender_id === userId ? r.receiver_id : r.sender_id
      );
      const { data: profiles } = friendIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url, location, is_verified").in("user_id", friendIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      return friendIds.map((id: string) => ({ user_id: id, ...(profileMap.get(id) || {}) }));
    },
    enabled: !!userId,
  });

  // Check friendship status between current user and a target
  const useFriendshipStatus = (targetUserId?: string) => {
    return useQuery({
      queryKey: ["friendship-status", userId, targetUserId],
      queryFn: async () => {
        // Check both directions
        const { data } = await (supabase as any)
          .from("friend_requests")
          .select("*")
          .or(
            `and(sender_id.eq.${userId},receiver_id.eq.${targetUserId}),and(sender_id.eq.${targetUserId},receiver_id.eq.${userId})`
          );
        if (!data || data.length === 0) return { status: "none" as const };
        const req = data[0];
        if (req.status === "accepted") return { status: "friends" as const, id: req.id };
        if (req.status === "pending" && req.sender_id === userId) return { status: "sent" as const, id: req.id };
        if (req.status === "pending" && req.receiver_id === userId) return { status: "received" as const, id: req.id };
        return { status: "none" as const };
      },
      enabled: !!userId && !!targetUserId && userId !== targetUserId,
    });
  };

  const sendRequest = useMutation({
    mutationFn: async ({ receiverId, message }: { receiverId: string; message?: string }) => {
      const trimmedMsg = message?.trim().slice(0, 500) || null;
      const { error } = await (supabase as any)
        .from("friend_requests")
        .insert({ sender_id: userId, receiver_id: receiverId, message: trimmedMsg });
      if (error) throw error;

      // Fire-and-forget push notification
      supabase.functions.invoke("send-friend-push", {
        body: { target_user_id: receiverId, actor_user_id: userId, type: "friend-request" },
      }).catch(() => {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["friendship-status"] });
      queryClient.invalidateQueries({ queryKey: ["friend-requests-incoming"] });
      toast({ title: "Request sent!", description: "Friend request has been sent." });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const acceptRequest = useMutation({
    mutationFn: async (requestId: string) => {
      // Get the request to find sender_id
      const { data: reqData } = await (supabase as any)
        .from("friend_requests")
        .select("sender_id")
        .eq("id", requestId)
        .single();

      const { error } = await (supabase as any)
        .from("friend_requests")
        .update({ status: "accepted" })
        .eq("id", requestId);
      if (error) throw error;

      // Fire-and-forget push notification to the original sender
      if (reqData?.sender_id) {
        supabase.functions.invoke("send-friend-push", {
          body: { target_user_id: reqData.sender_id, actor_user_id: userId, type: "friend-accepted" },
        }).catch(() => {});
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["friendship-status"] });
      queryClient.invalidateQueries({ queryKey: ["friend-requests-incoming"] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      toast({ title: "Accepted!", description: "You are now friends." });
    },
  });

  const rejectRequest = useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await (supabase as any)
        .from("friend_requests")
        .delete()
        .eq("id", requestId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["friendship-status"] });
      queryClient.invalidateQueries({ queryKey: ["friend-requests-incoming"] });
      toast({ title: "Declined", description: "Friend request declined." });
    },
  });

  const unfriend = useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await (supabase as any)
        .from("friend_requests")
        .delete()
        .eq("id", requestId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["friendship-status"] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      toast({ title: "Unfriended", description: "Removed from friends." });
    },
  });

  // Mutual friends between current user and target
  const useMutualFriends = (targetUserId?: string) => {
    return useQuery({
      queryKey: ["mutual-friends", userId, targetUserId],
      queryFn: async () => {
        // Get both users' friend lists
        const [myFriends, theirFriends] = await Promise.all([
          (supabase as any).from("friend_requests").select("sender_id, receiver_id").eq("status", "accepted").or(`sender_id.eq.${userId},receiver_id.eq.${userId}`),
          (supabase as any).from("friend_requests").select("sender_id, receiver_id").eq("status", "accepted").or(`sender_id.eq.${targetUserId},receiver_id.eq.${targetUserId}`),
        ]);

        const getIds = (data: any[], uid: string) =>
          (data || []).map((r: any) => (r.sender_id === uid ? r.receiver_id : r.sender_id));

        const myIds = new Set(getIds(myFriends.data || [], userId!));
        const theirIds = getIds(theirFriends.data || [], targetUserId!);
        const mutualIds = theirIds.filter((id: string) => myIds.has(id));

        if (!mutualIds.length) return [];

        const { data: profiles } = await supabase.from("profiles")
          .select("user_id, full_name, avatar_url")
          .in("user_id", mutualIds);
        return profiles || [];
      },
      enabled: !!userId && !!targetUserId && userId !== targetUserId,
    });
  };

  return {
    incomingQuery,
    friendsQuery,
    useFriendshipStatus,
    useMutualFriends,
    sendRequest,
    acceptRequest,
    rejectRequest,
    unfriend,
  };
}
