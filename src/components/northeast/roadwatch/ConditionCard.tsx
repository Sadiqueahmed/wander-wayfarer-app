import { Badge } from "@/components/ui/badge";
import { MapPin, Clock } from "lucide-react";
import { STATUS_CONFIG } from "./constants";
import type { TrafficCondition } from "./types";

const ConditionCard = ({ cond }: { cond: TrafficCondition }) => {
  const cfg = STATUS_CONFIG[cond.status];
  const Icon = cfg.icon;
  return (
    <div className="rounded-lg border border-border p-3 hover:bg-muted/30 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <Icon className={`h-4 w-4 mt-0.5 flex-shrink-0 ${cfg.colorClass}`} />
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{cond.name}</p>
            {cond.location && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{cond.location}</span>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-0.5">{cond.statusText}</p>
            {cond.trafficDuration && cond.normalDuration && (
              <p className="text-xs text-muted-foreground mt-0.5">
                <Clock className="inline h-3 w-3 mr-1" aria-hidden="true" />{cond.trafficDuration} (normally {cond.normalDuration})
              </p>
            )}
            {cond.source && (
              <p className="text-xs text-river mt-0.5">
                Source: {cond.sourceUrl ? (
                  <a href={cond.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{cond.source}</a>
                ) : cond.source}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          <Badge variant="outline" className={`text-xs ${cfg.badgeClass}`}>
            {cfg.label}
          </Badge>
          {cond.updatedAt && <span className="text-xs text-muted-foreground">{cond.updatedAt}</span>}
        </div>
      </div>
    </div>
  );
};

export default ConditionCard;
