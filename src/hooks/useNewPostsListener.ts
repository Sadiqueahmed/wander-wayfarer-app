import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Subscribes to inserts on community_posts and counts how many new posts
 * have appeared since the last reset. Excludes the current user's own posts.
 */
export function useNewPostsListener() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let myId: string | null = null;
    supabase.auth.getUser().then(({ data }) => { myId = data.user?.id ?? null; });

    const channel = supabase
      .channel("community-posts-inserts")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "community_posts" },
        (payload: any) => {
          const authorId = payload?.new?.user_id;
          if (authorId && authorId === myId) return;
          setCount((c) => c + 1);
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  return { count, reset: () => setCount(0) };
}