import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface Community {
  id: string;
  name: string;
  description: string | null;
  category: string;
  cover_image_url: string | null;
  creator_id: string;
  is_private: boolean;
  member_count: number;
  created_at: string;
  creator?: { full_name: string | null; avatar_url: string | null };
  is_member?: boolean;
}

export function useCommunities() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const communitiesQuery = useQuery({
    queryKey: ["communities"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await (supabase as any)
        .from("communities")
        .select("*, community_members(user_id)")
        .order("member_count", { ascending: false });
      if (error) throw error;

      const creatorIds = [...new Set((data || []).map((c: any) => c.creator_id))] as string[];
      const { data: profiles } = creatorIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", creatorIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      return (data || []).map((c: any) => ({
        ...c,
        creator: profileMap.get(c.creator_id) || null,
        is_member: user ? c.community_members?.some((m: any) => m.user_id === user.id) : false,
      })) as Community[];
    },
  });

  const createCommunity = useMutation({
    mutationFn: async (input: { name: string; description?: string; category: string; is_private: boolean; coverFile?: File }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      let cover_image_url: string | null = null;
      if (input.coverFile) {
        const path = `communities/${user.id}/${Date.now()}.${input.coverFile.name.split('.').pop()}`;
        const { error: upErr } = await supabase.storage.from("community-images").upload(path, input.coverFile);
        if (!upErr) {
          cover_image_url = supabase.storage.from("community-images").getPublicUrl(path).data.publicUrl;
        }
      }

      const { data, error } = await (supabase as any)
        .from("communities")
        .insert({
          name: input.name,
          description: input.description || null,
          category: input.category,
          is_private: input.is_private,
          creator_id: user.id,
          cover_image_url,
        })
        .select()
        .single();
      if (error) throw error;

      // Auto-join as admin
      await (supabase as any).from("community_members").insert({
        community_id: data.id,
        user_id: user.id,
        role: "admin",
      });

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communities"] });
      toast({ title: "Community created!", description: "Your community is live." });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const joinCommunity = useMutation({
    mutationFn: async (communityId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { error } = await (supabase as any).from("community_members").insert({
        community_id: communityId,
        user_id: user.id,
      });
      if (error) throw error;
      // Increment member count
      await (supabase as any).rpc("increment_member_count", { cid: communityId }).catch(() => {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communities"] });
      toast({ title: "Joined!" });
    },
  });

  const leaveCommunity = useMutation({
    mutationFn: async (communityId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      await (supabase as any).from("community_members").delete().match({
        community_id: communityId,
        user_id: user.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communities"] });
      toast({ title: "Left community" });
    },
  });

  return { communitiesQuery, createCommunity, joinCommunity, leaveCommunity };
}

export function useTopCommunities() {
  return useQuery({
    queryKey: ["top-communities"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("communities")
        .select("id, name, category, member_count, cover_image_url")
        .order("member_count", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data || [];
    },
  });
}
