import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export function useTripInvites() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createTripInvite = useMutation({
    mutationFn: async (input: {
      content: string;
      routeSummary: string;
      memberLimit: number;
      startDate?: string;
      tripId?: string;
      location?: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Create the post with type 'trip-invite'
      const { data: post, error } = await (supabase as any)
        .from("community_posts")
        .insert({
          user_id: user.id,
          content: input.content,
          location: input.location || null,
          tags: ["trip-invite"],
          post_type: "trip-invite",
        })
        .select()
        .single();
      if (error) throw error;

      // Create trip invite record
      const { error: invErr } = await (supabase as any)
        .from("trip_invites")
        .insert({
          post_id: post.id,
          trip_id: input.tripId || null,
          route_summary: input.routeSummary,
          member_limit: input.memberLimit,
          start_date: input.startDate || null,
        });
      if (invErr) throw invErr;

      return post;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
      toast({ title: "Trip invite posted!", description: "People can now request to join." });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const requestToJoin = useMutation({
    mutationFn: async ({ tripInviteId, message }: { tripInviteId: string; message?: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await (supabase as any)
        .from("trip_join_requests")
        .insert({
          trip_invite_id: tripInviteId,
          requester_id: user.id,
          message: message || null,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
      toast({ title: "Request sent!", description: "The organizer will review your request." });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return { createTripInvite, requestToJoin };
}
