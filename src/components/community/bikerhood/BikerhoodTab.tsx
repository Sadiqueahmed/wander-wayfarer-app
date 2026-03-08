import { useState } from "react";
import { useRidePlans } from "@/hooks/useRidePlans";
import CreateRideForm from "./CreateRideForm";
import RideCard from "./RideCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bike, Flame, CloudRain, Calendar, Mountain, Waves } from "lucide-react";

type Filter = "all" | "rain-ready" | "upcoming" | "secret-trails";

const BikerhoodTab = () => {
  const { ridesQuery, joinRide, leaveRide } = useRidePlans();
  const [filter, setFilter] = useState<Filter>("all");

  const rides = ridesQuery.data || [];
  const today = new Date().toISOString().split("T")[0];

  const filteredRides = rides.filter(ride => {
    if (filter === "rain-ready") return ride.is_rain_ready;
    if (filter === "upcoming") return ride.ride_date >= today;
    if (filter === "secret-trails") return ride.vehicle_tags.some(t =>
      t.includes("terrain:River-Side Trail") || t.includes("terrain:Secret Trail")
    );
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Hero banner — asphalt aesthetic */}
      <div className="relative rounded-xl overflow-hidden gradient-asphalt border border-neon-orange/20 p-6 md:p-8">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImEiIHBhdHRlcm5Vbml0cz0idXNlclNwYWNlT25Vc2UiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCI+PHBhdGggZD0iTTAgMGg2MHY2MEgweiIgZmlsbD0ibm9uZSIvPjxjaXJjbGUgY3g9IjMwIiBjeT0iMzAiIHI9IjEiIGZpbGw9InJnYmEoMjUxLDE0Niw2MCwwLjEpIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2EpIi8+PC9zdmc+')] opacity-40" />
        <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-neon-orange/20">
                <Bike className="h-6 w-6 text-neon-orange" />
              </div>
              <h2 className="text-2xl font-bold text-neon-orange">Bikerhood</h2>
              <Badge className="bg-neon-orange text-asphalt border-0 font-bold">
                <Flame className="h-3 w-3 mr-1" /> {rides.length} Rides
              </Badge>
            </div>
            <p className="text-muted-foreground text-sm max-w-lg">
              Find your pack. Plan epic rides across the Northeast — from dawn patrols to monsoon warriors and secret Brahmaputra trails.
            </p>
          </div>
          <CreateRideForm />
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {([
          { key: "all" as Filter, icon: null, label: "All Rides", color: "bg-neon-orange hover:opacity-90 text-asphalt" },
          { key: "upcoming" as Filter, icon: Calendar, label: "Upcoming", color: "bg-neon-orange hover:opacity-90 text-asphalt" },
          { key: "rain-ready" as Filter, icon: CloudRain, label: "Rain-Ready 🌧️", color: "bg-neon-cyan hover:opacity-90 text-asphalt" },
          { key: "secret-trails" as Filter, icon: Waves, label: "Secret Trails 🏞️", color: "bg-neon-lime hover:opacity-90 text-asphalt" },
        ]).map(f => (
          <Button key={f.key} variant={filter === f.key ? "default" : "outline"} size="sm"
            onClick={() => setFilter(f.key)}
            className={`gap-1.5 ${filter === f.key ? f.color + " font-bold" : "border-border/40"}`}>
            {f.icon && <f.icon className="h-3.5 w-3.5" />}
            {f.label}
          </Button>
        ))}
      </div>

      {/* Rides grid */}
      {ridesQuery.isLoading ? (
        <div className="grid md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-3 p-6 border rounded-lg gradient-asphalt border-border/20">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-20 w-full" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-8 rounded-full" />
                <Skeleton className="h-8 w-8 rounded-full" />
                <Skeleton className="h-8 w-8 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredRides.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground gradient-asphalt rounded-xl border border-border/20">
          <Bike className="h-12 w-12 mx-auto mb-3 opacity-30 text-neon-orange" />
          <p className="text-lg font-medium mb-1 text-neon-orange">No rides yet</p>
          <p className="text-sm">Be the first to create a ride and rally your pack!</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filteredRides.map(ride => (
            <RideCard
              key={ride.id}
              ride={ride}
              onJoin={(id) => joinRide.mutate(id)}
              onLeave={(id) => leaveRide.mutate(id)}
              isJoining={joinRide.isPending}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default BikerhoodTab;
