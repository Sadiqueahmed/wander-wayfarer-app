import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function usePostReach() {
  const trackView = useMutation({
    mutationFn: async (postId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      await (supabase as any).from("post_views").insert({
        post_id: postId,
        user_id: user?.id || null,
      });
    },
  });

  return { trackView };
}
