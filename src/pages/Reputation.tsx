import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Star, Shield, TrendingUp, MapPin, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface RankedTraveller {
  id: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  location: string | null;
  is_verified: boolean;
  completed_trips_count: number;
  interest_tags: string[] | null;
  avg_rating: number;
  total_ratings: number;
  top_tags: string[];
  posts_count: number;
  followers_count: number;
}

const Reputation = () => {
  const navigate = useNavigate();

  const { data: travellers, isLoading } = useQuery({
    queryKey: ["reputation-board"],
    queryFn: async () => {
      const { data: profiles } = await supabase.from("profiles").select("*").limit(50);
      if (!profiles?.length) return [];

      const enriched: RankedTraveller[] = await Promise.all(
        profiles.map(async (p) => {
          const [vibeRes, postsRes, followersRes] = await Promise.all([
            (supabase as any).rpc("get_user_vibe_score", { _user_id: p.user_id }),
            (supabase as any).from("community_posts").select("id", { count: "exact", head: true }).eq("user_id", p.user_id),
            (supabase as any).from("user_follows").select("id", { count: "exact", head: true }).eq("following_id", p.user_id),
          ]);

          const vibe = vibeRes.data?.[0] || { avg_rating: 0, total_ratings: 0, top_tags: [] };

          return {
            id: p.id,
            user_id: p.user_id,
            full_name: p.full_name,
            avatar_url: p.avatar_url,
            location: p.location,
            is_verified: p.is_verified,
            completed_trips_count: p.completed_trips_count,
            interest_tags: p.interest_tags,
            avg_rating: vibe.avg_rating || 0,
            total_ratings: vibe.total_ratings || 0,
            top_tags: vibe.top_tags || [],
            posts_count: postsRes.count || 0,
            followers_count: followersRes.count || 0,
          };
        })
      );

      // Only show those with at least 1 rating, sorted by avg_rating desc then total_ratings desc
      return enriched
        .filter((t) => t.total_ratings > 0)
        .sort((a, b) => b.avg_rating - a.avg_rating || b.total_ratings - a.total_ratings);
    },
  });

  const getMedal = (idx: number) => {
    if (idx === 0) return "🥇";
    if (idx === 1) return "🥈";
    if (idx === 2) return "🥉";
    return `#${idx + 1}`;
  };

  const getRatingColor = (rating: number) => {
    if (rating >= 4.5) return "text-amber-500";
    if (rating >= 3.5) return "text-primary";
    return "text-muted-foreground";
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Hero Section */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary rounded-full px-4 py-1.5 text-sm font-medium mb-4">
            <Trophy className="h-4 w-4" />
            Community Reputation
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">
            Top-Rated Travellers
          </h1>
          <p className="text-muted-foreground max-w-lg mx-auto">
            Meet the most trusted riders on TripWeave — ranked by post-trip vibe ratings from fellow travellers.
          </p>
        </div>

        {/* Leaderboard */}
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="flex items-center gap-4 p-5">
                  <Skeleton className="h-14 w-14 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-56" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : !travellers?.length ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Star className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-1">No ratings yet</h3>
              <p className="text-muted-foreground text-sm">
                Complete trips and rate your companions to see the leaderboard!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {travellers.map((t, index) => (
              <Card
                key={t.id}
                className={`cursor-pointer transition-all hover:shadow-md ${
                  index < 3 ? "border-primary/20 bg-primary/[0.02]" : ""
                }`}
                onClick={() => navigate(`/user/${t.user_id}`)}
              >
                <CardContent className="flex items-center gap-4 p-5">
                  {/* Rank */}
                  <div className="text-2xl font-bold w-10 text-center shrink-0">
                    {getMedal(index)}
                  </div>

                  {/* Avatar */}
                  <Avatar className="h-14 w-14 shrink-0">
                    <AvatarImage src={t.avatar_url || "/placeholder.svg"} />
                    <AvatarFallback className="text-lg">
                      {(t.full_name || "A").substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-foreground truncate">
                        {t.full_name || "Anonymous Rider"}
                      </h3>
                      {t.is_verified && (
                        <Badge className="bg-blue-500 text-white text-[10px] px-1.5 py-0 gap-0.5">
                          <Shield className="h-2.5 w-2.5" /> Verified
                        </Badge>
                      )}
                    </div>

                    {/* Stats row */}
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                      {t.location && (
                        <span className="flex items-center gap-0.5">
                          <MapPin className="h-3 w-3" /> {t.location}
                        </span>
                      )}
                      <span>{t.completed_trips_count} trips</span>
                      <span>{t.posts_count} posts</span>
                      <span className="flex items-center gap-0.5">
                        <Eye className="h-3 w-3" /> {t.followers_count} followers
                      </span>
                    </div>

                    {/* Vibe Tags */}
                    {t.top_tags.length > 0 && (
                      <div className="flex gap-1 mt-1.5 flex-wrap">
                        {t.top_tags.slice(0, 4).map((tag) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="text-[10px] px-2 py-0"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Rating */}
                  <div className="text-right shrink-0">
                    <div className={`flex items-center gap-1 justify-end ${getRatingColor(t.avg_rating)}`}>
                      <Star className="h-5 w-5 fill-current" />
                      <span className="text-2xl font-bold">{t.avg_rating}</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-0.5 justify-end mt-0.5">
                      <TrendingUp className="h-3 w-3" />
                      {t.total_ratings} rating{t.total_ratings !== 1 ? "s" : ""}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Reputation;
