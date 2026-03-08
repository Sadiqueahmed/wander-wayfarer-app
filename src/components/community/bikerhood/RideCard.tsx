import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Bike, MapPin, Users, Calendar, CloudRain, ChevronRight } from "lucide-react";
import { RidePlan } from "@/hooks/useRidePlans";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

const difficultyColors: Record<string, string> = {
  easy: "bg-green-500/20 text-green-400 border-green-500/30",
  moderate: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  hard: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  extreme: "bg-red-500/20 text-red-400 border-red-500/30",
};

const difficultyEmoji: Record<string, string> = {
  easy: "🟢", moderate: "🟡", hard: "🟠", extreme: "🔴",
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

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setCurrentUserId(data.user?.id ?? null));
  }, []);

  return (
    <Card className="border-border/60 bg-card/80 backdrop-blur-sm hover:border-orange-500/40 transition-all duration-300 overflow-hidden">
      {/* Top accent bar */}
      <div className="h-1 bg-gradient-to-r from-orange-500 via-red-500 to-orange-600" />

      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-bold text-lg truncate">{ride.title}</h3>
              {ride.is_rain_ready && (
                <Badge variant="outline" className="bg-blue-500/15 text-blue-400 border-blue-500/30 text-xs gap-1 shrink-0">
                  <CloudRain className="h-3 w-3" /> Rain-Ready
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 text-orange-500" />
              <span className="truncate">{ride.route}</span>
            </div>
          </div>
          <Badge variant="outline" className={`${difficultyColors[ride.difficulty] || difficultyColors.moderate} text-xs shrink-0`}>
            {difficultyEmoji[ride.difficulty]} {ride.difficulty}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {ride.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{ride.description}</p>
        )}

        {/* Vehicle tags */}
        {ride.vehicle_tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {ride.vehicle_tags.map(tag => (
              <Badge key={tag} variant="secondary" className="text-xs gap-1">
                <Bike className="h-3 w-3" /> {tag}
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
                    <Avatar className="h-8 w-8 border-2 border-background">
                      <AvatarImage src={p.profile?.avatar_url || undefined} />
                      <AvatarFallback className="text-xs bg-orange-500/20 text-orange-400">
                        {(p.profile?.full_name || "?")[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </TooltipTrigger>
                  <TooltipContent>{p.profile?.full_name || "Biker"}</TooltipContent>
                </Tooltip>
              ))}
            </TooltipProvider>
            {participants.length > 6 && (
              <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs border-2 border-background">
                +{participants.length - 6}
              </div>
            )}
          </div>

          {!isPast && !isCreator && (
            hasJoined ? (
              <Button variant="outline" size="sm" onClick={() => onLeave(ride.id)} className="text-xs">
                Leave Pack
              </Button>
            ) : spotsLeft > 0 ? (
              <Button size="sm" onClick={() => onJoin(ride.id)} disabled={isJoining}
                className="gap-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs">
                <ChevronRight className="h-3.5 w-3.5" />
                Join Pack {spotsLeft <= 3 && `(${spotsLeft} left)`}
              </Button>
            ) : (
              <Badge variant="secondary" className="text-xs">Pack Full</Badge>
            )
          )}
          {isCreator && (
            <Badge variant="outline" className="text-xs text-orange-400 border-orange-500/30">Your Ride</Badge>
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
