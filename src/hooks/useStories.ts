import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { resizePhoto } from "@/lib/images/resizePhoto";
import { checkMomentVideo } from "@/lib/community/moments";

export interface Story {
  id: string;
  user_id: string;
  media_url: string;
  media_type: string;
  caption: string | null;
  created_at: string;
  expires_at: string;
  profile?: { full_name: string | null; avatar_url: string | null };
  has_viewed?: boolean;
}

/**
 * Live moments, with each author's name and photo and whether I've watched it.
 * Two round trips: the moments, then profiles and my views together. The user
 * comes from the local session (getUser() would be one more trip to the server).
 */
export async function fetchStories(): Promise<Story[]> {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  const { data: stories, error } = await (supabase as any)
    .from("stories")
    .select("*")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) throw error;
  const userIds = [...new Set((stories || []).map((s: any) => s.user_id))] as string[];
  const [{ data: profiles }, { data: views }] = await Promise.all([
    userIds.length
      ? supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", userIds)
      : Promise.resolve({ data: [] as { user_id: string; full_name: string | null; avatar_url: string | null }[] }),
    user && stories?.length
      ? (supabase as any)
          .from("story_views")
          .select("story_id")
          .eq("viewer_id", user.id)
          .in("story_id", stories.map((s: any) => s.id))
      : Promise.resolve({ data: [] }),
  ]);
  const pMap = new Map((profiles || []).map((p) => [p.user_id, p]));
  const viewedSet = new Set((views || []).map((v: any) => v.story_id));
  return (stories || []).map((s: any) => ({
    ...s,
    profile: pMap.get(s.user_id),
    has_viewed: viewedSet.has(s.id),
  }));
}

export const STORIES_KEY = ["stories"] as const;

export function useStories() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const storiesQuery = useQuery({
    queryKey: STORIES_KEY,
    queryFn: fetchStories,
    refetchInterval: 60_000,
  });

  const createStory = useMutation({
    mutationFn: async ({ file, caption }: { file: File; caption?: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const mediaType = file.type.startsWith("video") ? "video" : "image";
      // Photos are shrunk in the browser (a 6 MB phone photo becomes ~300 KB),
      // so moments open fast for everyone on hill-road signal.
      let body: Blob = file;
      let ext = file.name.split(".").pop() || "bin";
      if (mediaType === "image") {
        body = await resizePhoto(file);
        ext = "jpg";
      } else {
        const problem = await checkMomentVideo(file);
        if (problem) throw new Error(problem);
      }
      const path = `${user.id}/stories/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("community-images")
        .upload(path, body, { contentType: mediaType === "image" ? "image/jpeg" : file.type, cacheControl: "86400" });
      if (upErr) throw upErr;
      const { data: { publicUrl } } = supabase.storage.from("community-images").getPublicUrl(path);
      const { error } = await (supabase as any).from("stories").insert({
        user_id: user.id,
        media_url: publicUrl,
        media_type: mediaType,
        caption: caption || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stories"] });
      toast({ title: "Moment shared", description: "Visible for 24 hours." });
    },
    onError: (e: any) => toast({ title: "Couldn't share the moment", description: e.message, variant: "destructive" }),
  });

  return { storiesQuery, createStory };
}
