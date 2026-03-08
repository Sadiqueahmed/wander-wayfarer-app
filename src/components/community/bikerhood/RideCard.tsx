import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Bike, MapPin, Users, Calendar, CloudRain, ChevronRight, Mountain } from "lucide-react";
import { RidePlan } from "@/hooks/useRidePlans";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { GOOGLE_MAPS_API_KEY } from "@/config/googleMaps";
import CompatibilityBadge from "@/components/community/CompatibilityBadge";

const difficultyColors: Record<string, string> = {
  easy: "bg-green-500/20 text-green-400 border-green-500/30",
  moderate: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  hard: "bg-neon-orange/20 text-neon-orange border-neon-orange/30",
  extreme: "bg-red-500/20 text-red-400 border-red-500/30",
};

const difficultyLabel: Record<string, string> = {
  easy: "🟢 Easy", moderate: "🟡 Moderate", hard: "🟠 Pro", extreme: "🔴 Extreme",
};

interface RideCardProps {
  ride: RidePlan;
  onJoin: (rideId: string) => void;
  onLeave: (rideId: string) => void;
  isJoining: boolean;
}

const RideCard = ({ ride, onJoin, onLeave, isJoining }: RideCardProps) => {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const participants = ride.participants || [];
  const spotsLeft = ride.max_riders - participants.length;
  const isCreator = currentUserId === ride.creator_id;
  const hasJoined = participants.some(p => p.user_id === currentUserId);
  const isPast = new Date(ride.ride_date) < new Date();

  const machineTags = ride.vehicle_tags.filter(t => !t.startsWith("terrain:"));
  const terrainTags = ride.vehicle_tags.filter(t => t.startsWith("terrain:")).map(t => t.replace("terrain:", ""));

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setCurrentUserId(data.user?.id ?? null));
  }, []);

  return (
    <Card className="gradient-asphalt border-border/30 hover:border-neon-orange/50 transition-all duration-300 overflow-hidden text-foreground">
      {/* Route map preview */}
      <div className="relative h-28 w-full overflow-hidden bg-muted/20">
        <img
          src={`https://maps.googleapis.com/maps/api/staticmap?size=600x200&scale=2&maptype=terrain&style=feature:all|element:labels|visibility:simplified&markers=size:small|color:0xff6b00|${encodeURIComponent(ride.route.split(/→|->|–|-|to/i)[0]?.trim() || ride.route)}&markers=size:small|color:0x22c55e|${encodeURIComponent(ride.route.split(/→|->|–|-|to/i).pop()?.trim() || ride.route)}&path=color:0xff6b00ff|weight:3|${ride.route.split(/→|->|–|-|to/i).map(s => encodeURIComponent(s.trim())).join("|")}&key=${GOOGLE_MAPS_API_KEY}`}
          alt={`Route: ${ride.route}`}
          className="w-full h-full object-cover opacity-80"
          loading="lazy"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-asphalt/90 to-transparent" />
      </div>

      {/* Neon accent bar */}
      <div className="h-1 bg-gradient-to-r from-neon-orange via-red-500 to-neon-lime" />

      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-bold text-lg truncate">{ride.title}</h3>
              {ride.is_rain_ready && (
                <Badge variant="outline" className="bg-neon-cyan/15 text-neon-cyan border-neon-cyan/30 text-xs gap-1 shrink-0">
                  <CloudRain className="h-3 w-3" /> Rain-Ready
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground flex-wrap">
              <MapPin className="h-3.5 w-3.5 text-neon-orange" />
              <span className="truncate">{ride.route}</span>
              <CompatibilityBadge authorId={ride.creator_id} />
            </div>
          </div>
          <Badge variant="outline" className={`${difficultyColors[ride.difficulty] || difficultyColors.moderate} text-xs shrink-0`}>
            {difficultyLabel[ride.difficulty] || ride.difficulty}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {ride.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{ride.description}</p>
        )}

        {/* Machine tags */}
        {machineTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {machineTags.map(tag => (
              <Badge key={tag} variant="outline" className="text-xs gap-1 border-neon-orange/30 text-neon-orange">
                <Bike className="h-3 w-3" /> {tag}
              </Badge>
            ))}
          </div>
        )}

        {/* Terrain tags */}
        {terrainTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {terrainTags.map(tag => (
              <Badge key={tag} variant="outline" className="text-xs gap-1 border-neon-lime/30 text-neon-lime">
                <Mountain className="h-3 w-3" /> {tag}
              </Badge>
            ))}
          </div>
        )}

        {/* Info row */}
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span>{format(new Date(ride.ride_date), "MMM d, yyyy")}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-muted-foreground" />
            <span>{participants.length}/{ride.max_riders} riders</span>
          </div>
        </div>

        {/* Participants avatars */}
        <div className="flex items-center justify-between">
          <div className="flex -space-x-2">
            <TooltipProvider>
              {participants.slice(0, 6).map((p) => (
                <Tooltip key={p.id}>
                  <TooltipTrigger>
                    <Avatar className="h-8 w-8 border-2 border-asphalt">
                      <AvatarImage src={p.profile?.avatar_url || undefined} />
                      <AvatarFallback className="text-xs bg-neon-orange/20 text-neon-orange">
                        {(p.profile?.full_name || "?")[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </TooltipTrigger>
                  <TooltipContent>{p.profile?.full_name || "Biker"}</TooltipContent>
                </Tooltip>
              ))}
            </TooltipProvider>
            {participants.length > 6 && (
              <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs border-2 border-asphalt">
                +{participants.length - 6}
              </div>
            )}
          </div>

          {!isPast && !isCreator && (
            hasJoined ? (
              <Button variant="outline" size="sm" onClick={() => onLeave(ride.id)} className="text-xs border-neon-orange/30 text-neon-orange hover:bg-neon-orange/10">
                Leave Pack
              </Button>
            ) : spotsLeft > 0 ? (
              <Button size="sm" onClick={() => onJoin(ride.id)} disabled={isJoining}
                className="gap-1.5 bg-neon-orange hover:opacity-90 text-asphalt font-bold text-xs">
                <ChevronRight className="h-3.5 w-3.5" />
                Join Pack {spotsLeft <= 3 && `(${spotsLeft} left)`}
              </Button>
            ) : (
              <Badge variant="secondary" className="text-xs">Pack Full</Badge>
            )
          )}
          {isCreator && (
            <Badge variant="outline" className="text-xs text-neon-orange border-neon-orange/30">Your Ride</Badge>
          )}
          {isPast && (
            <Badge variant="secondary" className="text-xs">Completed</Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default RideCard;
