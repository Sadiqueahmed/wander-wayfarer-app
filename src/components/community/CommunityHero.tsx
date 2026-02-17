import { Button } from "@/components/ui/button";
import { Camera, Users, MapIcon } from "lucide-react";
import { useCommunityStats } from "@/hooks/useCommunityPosts";
import { Skeleton } from "@/components/ui/skeleton";

interface CommunityHeroProps {
  onShareClick: () => void;
}

const CommunityHero = ({ onShareClick }: CommunityHeroProps) => {
  const { data: stats, isLoading } = useCommunityStats();

  const statItems = [
    { label: "Active Travelers", value: stats?.travelers || 0 },
    { label: "Group Trips", value: stats?.groupTrips || 0 },
    { label: "Photos Shared", value: stats?.photos || 0 },
    { label: "Posts", value: stats?.posts || 0 },
  ];

  return (
    <section className="relative py-16 bg-gradient-to-r from-primary/10 via-accent/10 to-secondary/10">
      <div className="container mx-auto px-4">
        <div className="text-center max-w-4xl mx-auto">
          <h1 className="text-5xl md:text-6xl font-bold mb-6">TripWeave Community</h1>
          <p className="text-xl text-muted-foreground mb-8">
            Connect with travelers, share experiences, and discover Northeast India together
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Button size="lg" className="gradient-hero text-primary-foreground" onClick={onShareClick}>
              <Camera className="h-5 w-5 mr-2" />
              Share Your Adventure
            </Button>
            <Button size="lg" variant="outline">
              <Users className="h-5 w-5 mr-2" />
              Join Group Trip
            </Button>
            <Button size="lg" variant="outline">
              <MapIcon className="h-5 w-5 mr-2" />
              Find Travel Buddies
            </Button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-12 max-w-2xl mx-auto">
            {statItems.map((stat) => (
              <div key={stat.label} className="text-center">
                {isLoading ? (
                  <Skeleton className="h-9 w-16 mx-auto mb-1" />
                ) : (
                  <div className="text-3xl font-bold text-primary">
                    {stat.value.toLocaleString()}
                  </div>
                )}
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default CommunityHero;
