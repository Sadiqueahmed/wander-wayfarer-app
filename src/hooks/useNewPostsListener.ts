import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const KEY = (uid: string) => `community:newPosts:lastSeen:${uid}`;
const ANON_KEY = "community:newPosts:lastSeen:anon";

/**
 * Counts new posts since the user last viewed the feed (persisted per user
 * in localStorage). Seeds the count from posts created after lastSeen, then
 * keeps it live via Realtime. Excludes the current user's own posts.
 */
export function useNewPostsListener() {
  const [count, setCount] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);

  const storageKey = userId ? KEY(userId) : ANON_KEY;

  useEffect(() => {
    let myId: string | null = null;
    let cancelled = false;

    const init = async () => {
      const { data } = await supabase.auth.getUser();
      myId = data.user?.id ?? null;
      if (cancelled) return;
      setUserId(myId);

      const key = myId ? KEY(myId) : ANON_KEY;
      let lastSeen = localStorage.getItem(key);
      if (!lastSeen) {
        lastSeen = new Date().toISOString();
        localStorage.setItem(key, lastSeen);
      }

      // Seed count with posts created since lastSeen (excluding mine)
      let query = supabase
        .from("community_posts")
        .select("id", { count: "exact", head: true })
        .gt("created_at", lastSeen);
      if (myId) query = query.neq("user_id", myId);
      const { count: seeded } = await query;
      if (!cancelled && typeof seeded === "number") setCount(seeded);
    };

    init();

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

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  const reset = () => {
    setCount(0);
    try {
      localStorage.setItem(storageKey, new Date().toISOString());
    } catch { /* storage unavailable (private mode); ignore */ }
  };

  return { count, reset };
}