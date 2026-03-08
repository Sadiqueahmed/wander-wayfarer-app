/**
 * MatchTab — Shows users sorted by compatibility score based on shared interest_tags.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, UserPlus, CheckCircle2, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface MatchedUser {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  is_verified: boolean;
  interest_tags: string[];
  shared_tags: string[];
  score: number;
}

const MatchTab = () => {
  const [matches, setMatches] = useState<MatchedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [myTags, setMyTags] = useState<string[]>([]);

  useEffect(() => {
    const compute = async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      // Fetch my profile
      const { data: myProfile } = await (supabase as any)
        .from("profiles")
        .select("interest_tags")
        .eq("user_id", user.id)
        .maybeSingle();

      const tags: string[] = myProfile?.interest_tags || [];
      setMyTags(tags);

      if (tags.length === 0) { setLoading(false); return; }

      // Fetch all profiles with interest_tags
      const { data: profiles } = await (supabase as any)
        .from("profiles")
        .select("user_id, full_name, avatar_url, bio, location, is_verified, interest_tags")
        .neq("user_id", user.id);

      if (!profiles) { setLoading(false); return; }

      const scored: MatchedUser[] = profiles
        .filter((p: any) => p.interest_tags && p.interest_tags.length > 0)
        .map((p: any) => {
          const theirTags: string[] = p.interest_tags || [];
          const shared = tags.filter((t: string) => theirTags.includes(t));
          const union = [...new Set([...tags, ...theirTags])];
          const score = Math.round((shared.length / union.length) * 100);
          return { ...p, shared_tags: shared, score };
        })
        .filter((p: MatchedUser) => p.score > 0)
        .sort((a: MatchedUser, b: MatchedUser) => b.score - a.score)
        .slice(0, 30);

      setMatches(scored);
      setLoading(false);
    };
    compute();
  }, []);

  if (loading) {
    return (
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-3">
              <div className="flex gap-3 items-center">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-6 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (myTags.length === 0) {
    return (
      <div className="text-center py-16">
        <Sparkles className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <h3 className="text-lg font-semibold mb-2">Set Your Interests First</h3>
        <p className="text-muted-foreground mb-4 max-w-md mx-auto">
          Add interest tags to your profile to find travelers with similar interests.
        </p>
        <Button asChild>
          <Link to="/profile">Go to Profile → Interests</Link>
        </Button>
      </div>
    );
  }

  if (matches.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <Sparkles className="h-12 w-12 mx-auto mb-4 opacity-40" />
        <p className="text-lg font-medium mb-2">No matches yet</p>
        <p>Other travelers haven't added matching interests yet. Check back later!</p>
      </div>
    );
  }

  const scoreColor = (score: number) =>
    score >= 75 ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30" :
    score >= 50 ? "bg-primary/10 text-primary border-primary/30" :
    "bg-amber-500/10 text-amber-600 border-amber-500/30";

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Your Travel Matches</h2>
        <p className="text-muted-foreground">
          Travelers ranked by shared interests ({myTags.length} tags)
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {matches.map((user) => (
          <Card key={user.user_id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-start gap-3">
                <Link to={`/user/${user.user_id}`}>
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={user.avatar_url || undefined} />
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {(user.full_name || "?")[0].toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Link>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Link to={`/user/${user.user_id}`} className="font-semibold text-sm truncate hover:underline">
                      {user.full_name || "Traveler"}
                    </Link>
                    {user.is_verified && <CheckCircle2 className="h-3.5 w-3.5 text-accent flex-shrink-0" />}
                  </div>
                  {user.location && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3 w-3" /> {user.location}
                    </p>
                  )}
                </div>
                <Badge variant="outline" className={`text-xs gap-0.5 shrink-0 ${scoreColor(user.score)}`}>
                  <Sparkles className="h-3 w-3" />
                  {user.score}%
                </Badge>
              </div>

              {user.bio && (
                <p className="text-xs text-muted-foreground line-clamp-2">{user.bio}</p>
              )}

              <div className="flex flex-wrap gap-1">
                {user.shared_tags.slice(0, 5).map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-[10px]">
                    {tag}
                  </Badge>
                ))}
                {user.shared_tags.length > 5 && (
                  <Badge variant="outline" className="text-[10px]">
                    +{user.shared_tags.length - 5} more
                  </Badge>
                )}
              </div>

              <Button variant="outline" size="sm" className="w-full gap-1.5" asChild>
                <Link to={`/user/${user.user_id}`}>
                  <UserPlus className="h-3.5 w-3.5" />
                  View Profile
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default MatchTab;
