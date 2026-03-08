import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Eye, TrendingUp, Shield, Flame, Star } from "lucide-react";

const BADGES_CONFIG = [
  { name: "Community Builder", icon: Shield, condition: (c: any) => c.posts_count >= 10, color: "text-blue-500" },
  { name: "Viral Nomad", icon: Flame, condition: (c: any) => c.total_reach >= 100, color: "text-orange-500" },
  { name: "Elite Traveler", icon: Star, condition: (c: any) => c.points >= 500, color: "text-yellow-500" },
];

const ReachLeaderboard = () => {
  const { data: leaders, isLoading } = useQuery({
    queryKey: ["reach-leaderboard"],
    queryFn: async () => {
      const { data: profiles } = await supabase.from("profiles").select("*").limit(10);

      const enriched = await Promise.all(
        (profiles || []).map(async (p) => {
          const [postsRes, followersRes, viewsRes, likesRes] = await Promise.all([
            (supabase as any).from("community_posts").select("id", { count: "exact", head: true }).eq("user_id", p.user_id),
            (supabase as any).from("user_follows").select("id", { count: "exact", head: true }).eq("following_id", p.user_id),
            (supabase as any).from("post_views").select("id", { count: "exact", head: true }).in(
              "post_id",
              (await (supabase as any).from("community_posts").select("id").eq("user_id", p.user_id)).data?.map((x: any) => x.id) || []
            ),
            (supabase as any).from("post_likes").select("id", { count: "exact", head: true }).in(
              "post_id",
              (await (supabase as any).from("community_posts").select("id").eq("user_id", p.user_id)).data?.map((x: any) => x.id) || []
            ),
          ]);

          const total_reach = (viewsRes.count || 0) + (likesRes.count || 0);
          return {
            ...p,
            posts_count: postsRes.count || 0,
            followers_count: followersRes.count || 0,
            total_reach,
            points: (postsRes.count || 0) * 50 + (followersRes.count || 0) * 10 + total_reach * 2,
          };
        })
      );

      return enriched.sort((a, b) => b.points - a.points);
    },
  });

  const getMedal = (idx: number) => {
    if (idx === 0) return "🥇";
    if (idx === 1) return "🥈";
    if (idx === 2) return "🥉";
    return `#${idx + 1}`;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-primary" />
            Top Travel Influencers
            <Badge variant="outline" className="text-xs ml-auto">This Month</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 p-4">
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
              ))}
            </div>
          ) : !leaders?.length ? (
            <p className="text-center py-8 text-muted-foreground">No contributors yet</p>
          ) : (
            <div className="space-y-3">
              {leaders.map((c, index) => {
                const earnedBadges = BADGES_CONFIG.filter((b) => b.condition(c));
                return (
                  <div
                    key={c.id}
                    className={`flex items-center gap-4 p-4 rounded-lg transition-colors ${
                      index < 3 ? "bg-primary/5 border border-primary/10" : "hover:bg-muted/50"
                    }`}
                  >
                    <div className="text-2xl font-bold w-10 text-center">{getMedal(index)}</div>
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={c.avatar_url || "/placeholder.svg"} />
                      <AvatarFallback>{(c.full_name || "A").substring(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold truncate">{c.full_name || "Anonymous"}</h4>
                        {c.is_verified && (
                          <Badge className="bg-blue-500 text-white text-[10px] px-1.5 py-0">✓ Verified</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                        <span>{c.posts_count} posts</span>
                        <span>{c.followers_count} followers</span>
                        <span className="flex items-center gap-0.5">
                          <Eye className="h-3 w-3" /> {c.total_reach} reach
                        </span>
                      </div>
                      {earnedBadges.length > 0 && (
                        <div className="flex gap-1 mt-1">
                          {earnedBadges.map((b) => (
                            <Badge key={b.name} variant="outline" className="text-[10px] gap-0.5 px-1.5">
                              <b.icon className={`h-2.5 w-2.5 ${b.color}`} />
                              {b.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xl font-bold text-primary">{c.points.toLocaleString()}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-0.5 justify-end">
                        <TrendingUp className="h-3 w-3" /> points
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ReachLeaderboard;
