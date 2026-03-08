import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const NE_STATES = ["Assam", "Meghalaya", "Nagaland", "Manipur", "Mizoram", "Tripura", "Arunachal Pradesh", "Sikkim"];

export function useSuggestions() {
  return useQuery({
    queryKey: ["suggestions"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { communities: [], people: [] };

      // 1. Get user's travel history — extract states from trip locations
      const { data: trips } = await supabase
        .from("trips")
        .select("start_location, end_location")
        .eq("user_id", user.id)
        .limit(20);

      // 2. Get user's preferences from profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("preferences")
        .eq("user_id", user.id)
        .single();

      const prefs = (profile?.preferences as any) || {};
      const favStates: string[] = prefs.favorite_states || [];

      // Extract states mentioned in trips
      const tripTexts = (trips || []).flatMap((t) => [t.start_location, t.end_location].filter(Boolean));
      const visitedStates = NE_STATES.filter((s) =>
        tripTexts.some((t) => t.toLowerCase().includes(s.toLowerCase()))
      );

      const relevantStates = [...new Set([...favStates, ...visitedStates])];

      // 3. Get communities user hasn't joined, prioritize matching categories
      const { data: memberOf } = await (supabase as any)
        .from("community_members")
        .select("community_id")
        .eq("user_id", user.id);
      const joinedIds = (memberOf || []).map((m: any) => m.community_id);

      let communityQuery = (supabase as any)
        .from("communities")
        .select("id, name, category, member_count, cover_image_url, description")
        .order("member_count", { ascending: false })
        .limit(20);

      const { data: allCommunities } = await communityQuery;
      
      // Score communities based on relevance
      const scoredCommunities = (allCommunities || [])
        .filter((c: any) => !joinedIds.includes(c.id))
        .map((c: any) => {
          let score = c.member_count;
          // Boost if category matches travel interests
          const catLower = (c.category || "").toLowerCase();
          const nameLower = (c.name || "").toLowerCase();
          const descLower = (c.description || "").toLowerCase();
          
          for (const state of relevantStates) {
            if (nameLower.includes(state.toLowerCase()) || descLower.includes(state.toLowerCase())) {
              score += 100;
            }
          }
          // Boost biking communities if user has bike trips
          if (tripTexts.length > 0 && (catLower === "biking" || nameLower.includes("biker"))) {
            score += 50;
          }
          return { ...c, score };
        })
        .sort((a: any, b: any) => b.score - a.score)
        .slice(0, 5);

      // 4. Suggest people — active posters from similar locations
      const { data: followingData } = await (supabase as any)
        .from("user_follows")
        .select("following_id")
        .eq("follower_id", user.id);
      const followingIds = new Set((followingData || []).map((f: any) => f.following_id));
      followingIds.add(user.id);

      // Get active posters
      const { data: recentPosts } = await (supabase as any)
        .from("community_posts")
        .select("user_id, location")
        .order("created_at", { ascending: false })
        .limit(100);

      // Count posts per user and score by location overlap
      const userScores = new Map<string, number>();
      for (const post of (recentPosts || [])) {
        if (followingIds.has(post.user_id)) continue;
        const current = userScores.get(post.user_id) || 0;
        let bonus = 1;
        if (post.location) {
          for (const state of relevantStates) {
            if (post.location.toLowerCase().includes(state.toLowerCase())) {
              bonus += 5;
            }
          }
        }
        userScores.set(post.user_id, current + bonus);
      }

      const topUserIds = [...userScores.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([uid]) => uid);

      const { data: suggestedProfiles } = topUserIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url, is_verified, completed_trips_count").in("user_id", topUserIds)
        : { data: [] };

      return {
        communities: scoredCommunities,
        people: (suggestedProfiles || []).map((p) => ({
          ...p,
          relevance_score: userScores.get(p.user_id) || 0,
        })),
      };
    },
    staleTime: 5 * 60 * 1000,
  });
}
