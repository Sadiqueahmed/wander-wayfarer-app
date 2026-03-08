import { useAllBadges } from "./BikerBadges";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

const categoryLabels: Record<string, string> = {
  achievement: "🏆 Achievements",
  milestone: "🎯 Milestones",
  leadership: "👑 Leadership",
  social: "🤝 Social",
  trust: "✅ Trust",
};

const BadgeShowcase = () => {
  const { data: badges, isLoading } = useAllBadges();

  if (isLoading) return null;

  const grouped = (badges || []).reduce((acc: Record<string, any[]>, b: any) => {
    (acc[b.category] = acc[b.category] || []).push(b);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold">Biker Badges</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Earn badges by riding, exploring, and contributing to the community
        </p>
      </div>

      {Object.entries(grouped).map(([category, catBadges]) => (
        <div key={category}>
          <h3 className="font-semibold text-lg mb-3">
            {categoryLabels[category] || category}
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {(catBadges as any[]).map((badge) => {
              const Icon = iconMap[badge.icon] || Shield;
              return (
                <Card
                  key={badge.id}
                  className="relative overflow-hidden hover:shadow-md transition-shadow"
                  style={{ borderColor: badge.color + "30" }}
                >
                  <CardContent className="p-4 text-center">
                    <div
                      className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center"
                      style={{ backgroundColor: badge.color + "20" }}
                    >
                      <Icon className="h-6 w-6" style={{ color: badge.color }} />
                    </div>
                    <p className="font-semibold text-sm">{badge.name}</p>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {badge.description}
                    </p>
                    <Badge
                      variant="outline"
                      className="mt-2 text-[10px]"
                      style={{ borderColor: badge.color + "40", color: badge.color }}
                    >
                      {badge.requirement_type === "manual"
                        ? "Special"
                        : `${badge.requirement_value}+ needed`}
                    </Badge>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

export default BadgeShowcase;
