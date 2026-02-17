import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Trophy } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const LeaderboardTab = () => {
  const { data: contributors, isLoading } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: async () => {
      // Get profiles with post counts
      const { data: profiles, error } = await supabase
        .from("profiles")
        .select("*")
        .limit(10);
      if (error) throw error;

      // For each profile, get post count and follower count
      const enriched = await Promise.all(
        (profiles || []).map(async (p) => {
          const [postsRes, followersRes] = await Promise.all([
            (supabase as any).from("community_posts").select("id", { count: "exact", head: true }).eq("user_id", p.user_id),
            (supabase as any).from("user_follows").select("id", { count: "exact", head: true }).eq("following_id", p.user_id),
          ]);
          return {
            ...p,
            posts_count: postsRes.count || 0,
            followers_count: followersRes.count || 0,
            points: (postsRes.count || 0) * 50 + (followersRes.count || 0) * 10,
          };
        })
      );

      return enriched.sort((a, b) => b.points - a.points);
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-primary" />
          Top Contributors
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 p-4">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
            ))}
          </div>
        ) : !contributors?.length ? (
          <p className="text-center py-8 text-muted-foreground">No contributors yet</p>
        ) : (
          <div className="space-y-4">
            {contributors.map((c, index) => (
              <div key={c.id} className="flex items-center gap-4 p-4 rounded-lg hover:bg-muted/50 transition-colors">
                <div
                  className={`text-2xl font-bold w-12 h-12 rounded-full flex items-center justify-center ${
                    index === 0
                      ? "bg-primary/20 text-primary"
                      : index === 1
                      ? "bg-muted text-muted-foreground"
                      : index === 2
                      ? "bg-accent/20 text-accent"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  #{index + 1}
                </div>
                <Avatar className="h-12 w-12">
                  <AvatarImage src={c.avatar_url || "/placeholder.svg"} />
                  <AvatarFallback>{(c.full_name || "A").substring(0, 2)}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h4 className="font-semibold">{c.full_name || "Anonymous"}</h4>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>{c.posts_count} posts</span>
                    <span>{c.followers_count} followers</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold text-primary">{c.points.toLocaleString()}</div>
                  <div className="text-sm text-muted-foreground">points</div>
                </div>
                <Button variant="outline" size="sm">
                  Follow
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default LeaderboardTab;
