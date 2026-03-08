import { Badge } from "@/components/ui/badge";
import { Car, Plane } from "lucide-react";
import { STATUS_CONFIG, MAJOR_HIGHWAYS } from "./constants";

const InfrastructureHealthTab = () => {
  return (
    <div className="space-y-2">
      {MAJOR_HIGHWAYS.map((hw) => {
        const cfg = STATUS_CONFIG[hw.status];
        const Icon = cfg.icon;
        return (
          <div key={hw.id} className="rounded-lg border border-border p-3 hover:bg-muted/30 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 flex-1 min-w-0">
                <Icon className={`h-4 w-4 mt-0.5 flex-shrink-0 ${cfg.colorClass}`} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{hw.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {hw.from} → {hw.to}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">{hw.statusText}</p>
                  <div className="flex items-center gap-1 mt-1.5">
                    {hw.recommendation.toLowerCase().includes("fly") ? (
                      <Plane className="h-3 w-3 text-river flex-shrink-0" />
                    ) : (
                      <Car className="h-3 w-3 text-river flex-shrink-0" />
                    )}
                    <p className="text-xs text-river font-medium">{hw.recommendation}</p>
                  </div>
                </div>
              </div>
              <Badge variant="outline" className={`text-xs flex-shrink-0 ${cfg.badgeClass}`}>
                {cfg.label}
              </Badge>
            </div>
          </div>
        );
      })}

      <p className="text-xs text-muted-foreground text-center pt-1">
        🛣️ Major highway status — helps decide flight vs. drive
      </p>
    </div>
  );
};

export default InfrastructureHealthTab;
