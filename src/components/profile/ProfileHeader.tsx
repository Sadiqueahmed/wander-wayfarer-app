/**
 * ProfileHeader — Enhanced profile header with cover, avatar, and travel stats.
 */
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Camera, MapPin, Calendar, Route, BookHeart } from "lucide-react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import type { Trip } from "@/hooks/useTrips";

interface ProfileHeaderProps {
  user: SupabaseUser;
  profile: any;
  trips: Trip[];
  diaryCount: number;
}

function computeStats(trips: Trip[]) {
  const completed = trips.filter((t) => t.status === "completed").length;
  const totalDistance = trips.reduce((sum, t) => sum + (t.total_distance || 0), 0);
  const states = new Set(
    trips
      .map((t) => [t.start_location, t.end_location])
      .flat()
      .filter(Boolean)
  );
  return { completed, totalDistance: Math.round(totalDistance), statesVisited: Math.min(states.size, 8) };
}

const ProfileHeader = ({ user, profile, trips, diaryCount }: ProfileHeaderProps) => {
  const stats = computeStats(trips);
  const memberSince = new Date(user.created_at || "").toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="relative mb-8">
      {/* Cover gradient */}
      <div className="h-40 sm:h-48 rounded-2xl overflow-hidden bg-gradient-to-br from-primary/80 via-secondary/70 to-accent/60 relative">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;charset=utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20100%20100%22%3E%3Cpath%20d%3D%22M20%2080%20Q30%2040%2050%2060%20Q70%2080%2080%2030%22%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.08)%22%20stroke-width%3D%222%22%2F%3E%3C%2Fsvg%3E')] bg-repeat opacity-60" />
        <div className="absolute bottom-3 right-4 flex gap-2">
          <Badge variant="secondary" className="bg-background/20 backdrop-blur-sm text-primary-foreground border-0 text-xs">
            🌿 Northeast Explorer
          </Badge>
        </div>
      </div>

      {/* Avatar + info overlapping cover */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 -mt-14 sm:-mt-16 px-4 sm:px-6">
        <div className="relative flex-shrink-0">
          <Avatar className="h-28 w-28 sm:h-32 sm:w-32 border-4 border-background shadow-xl">
            <AvatarImage src={profile?.avatar_url} alt={profile?.full_name || user.email} />
            <AvatarFallback className="text-3xl font-bold bg-primary text-primary-foreground">
              {profile?.full_name?.charAt(0) || user.email?.charAt(0)?.toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <Button
            size="icon"
            variant="secondary"
            className="absolute bottom-1 right-1 h-8 w-8 rounded-full shadow-md"
          >
            <Camera className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 min-w-0 pb-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {profile?.full_name || "Traveller"}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mt-1">
            <span className="flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Joined {memberSince}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {user.email}
            </span>
          </div>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-4 gap-3 mt-6 px-2">
        {[
          { label: "Trips", value: trips.length, icon: Route },
          { label: "Completed", value: stats.completed, icon: MapPin },
          { label: "Distance", value: stats.totalDistance > 0 ? `${stats.totalDistance} km` : "—", icon: Route },
          { label: "Diary Entries", value: diaryCount, icon: BookHeart },
        ].map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col items-center p-3 rounded-xl bg-card border border-border text-center"
          >
            <stat.icon className="h-4 w-4 text-primary mb-1" />
            <span className="text-lg sm:text-xl font-bold text-foreground">{stat.value}</span>
            <span className="text-xs text-muted-foreground">{stat.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProfileHeader;
