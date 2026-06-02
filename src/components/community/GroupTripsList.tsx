import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, Star, Heart, Plus, HandCoins } from "lucide-react";
import { useGroupTrips } from "@/hooks/useCommunityPosts";
import { Skeleton } from "@/components/ui/skeleton";
import CompatibilityBadge from "./CompatibilityBadge";

const GroupTripsList = () => {
  const { tripsQuery, joinTrip } = useGroupTrips();
  const trips = tripsQuery.data || [];

  return (
    <div>
      <div className="mb-6 flex justify-between items-center">
        <h2 className="text-2xl font-bold">Group Trips</h2>
        <Button className="gradient-hero text-primary-foreground">
          <Plus className="h-4 w-4 mr-2" />
          Create Trip
        </Button>
      </div>

      {tripsQuery.isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="border rounded-lg overflow-hidden">
              <Skeleton className="h-48 w-full" />
              <div className="p-4 space-y-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-10 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : trips.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-lg font-medium mb-2">No group trips yet</p>
          <p>Create the first group trip for the community!</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {trips.map((trip: any) => (
            <Card key={trip.id} className={`overflow-hidden hover:shadow-xl transition-all duration-300 ${trip.is_featured ? "ring-2 ring-primary/20" : ""}`}>
              <div className="relative">
                <img src={trip.image_url || "/placeholder.svg"} alt={trip.title} className="w-full h-48 object-cover" loading="lazy" decoding="async" />
                <div className="absolute top-3 left-3">
                  <Badge className={trip.difficulty === "Easy" ? "bg-accent text-accent-foreground" : trip.difficulty === "Challenging" ? "bg-destructive" : "bg-primary"}>
                    {trip.difficulty}
                  </Badge>
                </div>
                {trip.is_featured && (
                  <Badge className="absolute top-3 right-3 bg-primary text-primary-foreground">Featured</Badge>
                )}
                <div className="absolute bottom-3 right-3 bg-foreground/70 text-background px-2 py-1 rounded text-sm">
                  {trip.participants_count}/{trip.max_participants} joined
                </div>
              </div>

              <CardHeader>
                <CardTitle className="text-lg">{trip.title}</CardTitle>
                <div className="flex items-center gap-2 text-sm text-muted-foreground flex-wrap">
                  <div className="flex items-center gap-1">
                    <Users className="h-4 w-4" />
                    <span>by {trip.organizer?.full_name || "Anonymous"}</span>
                  </div>
                  {trip.organizer_id && <CompatibilityBadge authorId={trip.organizer_id} />}
                </div>
              </CardHeader>

              <CardContent>
                {trip.description && <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{trip.description}</p>}
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-muted-foreground">Start Date</span>
                      <p className="font-medium">{trip.start_date || "TBD"}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Duration</span>
                      <p className="font-medium">{trip.duration || "TBD"}</p>
                    </div>
                  </div>
                  {trip.cost && (
                    <div className="flex justify-between items-center">
                      <span className="text-2xl font-bold text-primary">{trip.cost}</span>
                      <span className="text-sm text-muted-foreground">per person</span>
                    </div>
                  )}
                  <Badge className="bg-accent/20 text-accent-foreground border border-accent/30 gap-1 text-xs w-fit">
                    <HandCoins className="h-3 w-3" />
                    Looking for Buddies to split costs
                  </Badge>
                  {trip.highlights?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {trip.highlights.slice(0, 3).map((h: string, i: number) => (
                        <Badge key={i} variant="outline" className="text-xs">{h}</Badge>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Button
                      className="flex-1"
                      onClick={() => joinTrip.mutate(trip.id)}
                      disabled={trip.participants_count >= trip.max_participants || joinTrip.isPending}
                    >
                      {trip.participants_count >= trip.max_participants ? "Trip Full" : "Join Trip"}
                    </Button>
                    <Button variant="outline" size="sm">
                      <Heart className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default GroupTripsList;
