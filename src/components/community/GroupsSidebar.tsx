import { useTopCommunities } from "@/hooks/useCommunities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Crown, TrendingUp } from "lucide-react";

const GroupsSidebar = () => {
  const { data: communities, isLoading } = useTopCommunities();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Top Communities
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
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
              <div key={c.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors">
                <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center overflow-hidden shrink-0">
                  {c.cover_image_url ? (
                    <img src={c.cover_image_url} alt="" className="w-full h-full object-cover" />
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
                <Badge variant="outline" className="text-[10px] shrink-0">{c.category}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Suggested People placeholder */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" />
            Suggested For You
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            Follow travelers and join communities to get personalized suggestions
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default GroupsSidebar;
