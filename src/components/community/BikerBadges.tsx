import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Compass, Map, CloudRain, Award, Zap, Globe, Sunrise, Users, Bike,
  Wrench, Camera, Moon, Mountain, Waves, CheckCircle2, Shield,
} from "lucide-react";

const iconMap: Record<string, React.ElementType> = {
  compass: Compass, map: Map, "cloud-rain": CloudRain, award: Award,
  zap: Zap, globe: Globe, sunrise: Sunrise, users: Users, bike: Bike,
  wrench: Wrench, camera: Camera, moon: Moon, mountain: Mountain,
  waves: Waves, "check-circle": CheckCircle2, shield: Shield,
};

interface BikerBadgesProps {
  userId: string;
  compact?: boolean;
}

export function useUserBadges(userId: string) {
  return useQuery({
    queryKey: ["user-badges", userId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("user_badges")
        .select("*, biker_badges(*)")
        .eq("user_id", userId);
      if (error) throw error;
      return (data || []).map((ub: any) => ub.biker_badges);
    },
    enabled: !!userId,
  });
}

export function useAllBadges() {
  return useQuery({
    queryKey: ["all-biker-badges"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("biker_badges")
        .select("*")
        .order("category", { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });
}

const BikerBadges = ({ userId, compact = false }: BikerBadgesProps) => {
  const { data: badges } = useUserBadges(userId);

  if (!badges?.length) return null;

  return (
    <TooltipProvider>
      <div className={`flex flex-wrap gap-1 ${compact ? "" : "gap-1.5"}`}>
        {badges.map((badge: any) => {
          const Icon = iconMap[badge.icon] || Shield;
          return (
            <Tooltip key={badge.id}>
              <TooltipTrigger asChild>
                <div
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    compact ? "px-1.5 py-0" : ""
                  }`}
                  style={{
                    borderColor: badge.color + "40",
                    backgroundColor: badge.color + "15",
                    color: badge.color,
                  }}
                >
                  <Icon className={compact ? "h-2.5 w-2.5" : "h-3 w-3"} />
                  {!compact && badge.name}
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-semibold">{badge.name}</p>
                <p className="text-xs text-muted-foreground">{badge.description}</p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
};

export default BikerBadges;
