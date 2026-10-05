import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface BookmarkCollection {
  id: string;
  name: string;
  emoji: string;
  count: number;
}

export function useCollections() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const collectionsQuery = useQuery({
    queryKey: ["bookmark-collections"],
    queryFn: async (): Promise<BookmarkCollection[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const [{ data: collections }, { data: bookmarks }] = await Promise.all([
        (supabase as any).from("bookmark_collections").select("*").eq("user_id", user.id).order("created_at"),
        (supabase as any).from("post_bookmarks").select("collection_id").eq("user_id", user.id),
      ]);
      return (collections || []).map((c: any) => ({
        ...c,
        count: (bookmarks || []).filter((b: any) => b.collection_id === c.id).length,
      }));
    },
  });

  const createCollection = useMutation({
    mutationFn: async ({ name, emoji }: { name: string; emoji?: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in to create a collection");
      const { data, error } = await (supabase as any)
        .from("bookmark_collections")
        .insert({ user_id: user.id, name, emoji: emoji || "📌" })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmark-collections"] });
      toast({ title: "Collection created" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const deleteCollection = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("bookmark_collections").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmark-collections"] });
      queryClient.invalidateQueries({ queryKey: ["saved-posts"] });
      toast({ title: "Collection deleted" });
    },
  });

  const assignToCollection = useMutation({
    mutationFn: async ({ postId, collectionId }: { postId: string; collectionId: string | null }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { error } = await (supabase as any)
        .from("post_bookmarks")
        .update({ collection_id: collectionId })
        .match({ post_id: postId, user_id: user.id });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmark-collections"] });
      queryClient.invalidateQueries({ queryKey: ["saved-posts"] });
      toast({ title: "Saved to collection" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return { collectionsQuery, createCollection, deleteCollection, assignToCollection };
}
