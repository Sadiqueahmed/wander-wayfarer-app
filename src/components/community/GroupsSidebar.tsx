import { useTopCommunities } from "@/hooks/useCommunities";
import { useSuggestions } from "@/hooks/useSuggestions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Crown, TrendingUp, UserPlus, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";

const GroupsSidebar = () => {
  const { data: communities, isLoading } = useTopCommunities();
  const { data: suggestions, isLoading: sugLoading } = useSuggestions();

  return (
    <div className="space-y-6">
      {/* Top Communities */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Top Communities
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
            ))
          ) : !communities?.length ? (
            <p className="text-sm text-muted-foreground text-center py-4">No communities yet</p>
          ) : (
            communities.map((c: any, i: number) => (
              <Link
                key={c.id}
                to={`/community/${c.id}`}
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
              >
                <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center overflow-hidden shrink-0">
                  {c.cover_image_url ? (
                    <img src={c.cover_image_url} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
                  ) : (
                    <span className="text-sm font-bold text-primary">#{i + 1}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate flex items-center gap-1">
                    {c.name}
                    {i === 0 && <Crown className="h-3 w-3 text-primary" />}
                  </p>
                  <p className="text-xs text-muted-foreground">{c.member_count} members</p>
                </div>
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      {/* Suggested Communities */}
      {suggestions?.communities && suggestions.communities.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Suggested Communities
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {suggestions.communities.slice(0, 3).map((c: any) => (
              <Link
                key={c.id}
                to={`/community/${c.id}`}
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
              >
                <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center overflow-hidden shrink-0">
                  {c.cover_image_url ? (
                    <img src={c.cover_image_url} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
                  ) : (
                    <Users className="h-4 w-4 text-primary" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{c.name}</p>
                  <p className="text-xs text-muted-foreground">{c.member_count} members • {c.category}</p>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Suggested People */}
      {suggestions?.people && suggestions.people.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-primary" />
              People You May Know
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {suggestions.people.slice(0, 4).map((p: any) => (
              <div key={p.user_id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                <Avatar className="h-9 w-9">
                  <AvatarImage src={p.avatar_url || "/placeholder.svg"} />
                  <AvatarFallback className="text-xs">{(p.full_name || "?").substring(0, 2)}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate flex items-center gap-1">
                    {p.full_name || "Traveler"}
                    {p.is_verified && <CheckCircle2 className="h-3 w-3 text-primary fill-primary/20" />}
                  </p>
                  <p className="text-xs text-muted-foreground">{p.completed_trips_count || 0} trips</p>
                </div>
                <Button variant="outline" size="sm" className="h-7 text-xs shrink-0">
                  Follow
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Fallback if no suggestions yet */}
      {sugLoading && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Suggested For You
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default GroupsSidebar;
