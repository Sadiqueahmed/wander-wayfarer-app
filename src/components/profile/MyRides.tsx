import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Bike, MapPin, Calendar, Users, ChevronRight } from "lucide-react";
import { format } from "date-fns";

interface MyRidesProps {
  userId: string;
}

const MyRides = ({ userId }: MyRidesProps) => {
  const { data: rides, isLoading } = useQuery({
    queryKey: ["my-rides", userId],
    queryFn: async () => {
      // Rides I created
      const { data: created } = await supabase
        .from("ride_plans" as any)
        .select("*")
        .eq("creator_id", userId)
        .order("ride_date", { ascending: false });

      // Rides I joined
      const { data: joined } = await supabase
        .from("ride_participants" as any)
        .select("ride_id")
        .eq("user_id", userId);

      const joinedIds = ((joined as any[]) || []).map((j: any) => j.ride_id);

      let joinedRides: any[] = [];
      if (joinedIds.length > 0) {
        const { data } = await supabase
          .from("ride_plans" as any)
          .select("*")
          .in("id", joinedIds)
          .order("ride_date", { ascending: false });
        joinedRides = (data as any[]) || [];
      }

      // Deduplicate (creator rides may also be in joined)
      const allRides = [...((created as any[]) || [])];
      const createdIds = new Set(allRides.map((r) => r.id));
      for (const r of joinedRides) {
        if (!createdIds.has(r.id)) allRides.push(r);
      }

      // Fetch participant counts
      const rideIds = allRides.map((r) => r.id);
      const { data: participants } = await supabase
        .from("ride_participants" as any)
        .select("ride_id")
        .in("ride_id", rideIds);

      const countMap = new Map<string, number>();
      for (const p of (participants as any[]) || []) {
        countMap.set(p.ride_id, (countMap.get(p.ride_id) || 0) + 1);
      }

      return allRides
        .map((r) => ({
          ...r,
          participantCount: countMap.get(r.id) || 0,
          isCreator: r.creator_id === userId,
          vehicle_tags: r.vehicle_tags || [],
        }))
        .sort((a, b) => new Date(b.ride_date).getTime() - new Date(a.ride_date).getTime());
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bike className="h-5 w-5" /> Group rides
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  const isPast = (date: string) => new Date(date) < new Date();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bike className="h-5 w-5 text-primary" />
          Group rides
          {rides && rides.length > 0 && (
            <Badge variant="secondary" className="ml-auto text-xs">
              {rides.length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!rides || rides.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Bike className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">No rides yet. Create or join one from the Bikerhood tab!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {rides.map((ride: any) => {
              const machineTags = ride.vehicle_tags.filter((t: string) => !t.startsWith("terrain:"));
              const past = isPast(ride.ride_date);

              return (
                <div
                  key={ride.id}
                  className={`p-4 rounded-lg border transition-colors ${
                    past ? "bg-muted/30 opacity-70" : "bg-muted/10 hover:bg-muted/20"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-semibold truncate">{ride.title}</h4>
                        {ride.isCreator && (
                          <Badge variant="outline" className="text-[10px] shrink-0 border-primary/30 text-primary">
                            Creator
                          </Badge>
                        )}
                        {past && (
                          <Badge variant="secondary" className="text-[10px] shrink-0">
                            Past
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
                        <MapPin className="h-3 w-3" />
                        <span className="truncate">{ride.route}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(ride.ride_date), "MMM d, yyyy")}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {ride.participantCount}/{ride.max_riders}
                        </span>
                      </div>
                      {machineTags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {machineTags.slice(0, 3).map((tag: string) => (
                            <Badge key={tag} variant="outline" className="text-[10px]">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default MyRides;
