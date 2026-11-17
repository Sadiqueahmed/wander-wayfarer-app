import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sun, CloudRain, Snowflake, AlertTriangle } from "lucide-react";
import { getSeasonalOutlook, ALL_MONTHS } from "./constants";
import type { SeasonalOutlook } from "./types";

const INTENSITY_CONFIG: Record<SeasonalOutlook["intensity"], { icon: typeof Sun; colorClass: string; badgeClass: string; label: string }> = {
  ideal: { icon: Sun, colorClass: "text-safe", badgeClass: "bg-safe/10 text-safe border-safe/30", label: "Ideal" },
  good: { icon: Sun, colorClass: "text-river", badgeClass: "bg-river/10 text-river border-river/30", label: "Good" },
  caution: { icon: CloudRain, colorClass: "text-travel-warning", badgeClass: "bg-travel-warning/10 text-travel-warning border-travel-warning/30", label: "Caution" },
  avoid: { icon: Snowflake, colorClass: "text-danger", badgeClass: "bg-danger/10 text-danger border-danger/30", label: "Avoid" },
};

const SeasonalOutlookTab = () => {
  const currentMonthIdx = new Date().getMonth();
  const [selectedMonth, setSelectedMonth] = useState(ALL_MONTHS[currentMonthIdx]);
  const outlook = getSeasonalOutlook(selectedMonth);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">Typical for the month, by region</p>
        <Select value={selectedMonth} onValueChange={setSelectedMonth}>
          <SelectTrigger className="w-24 h-7 text-xs" aria-label="Month">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ALL_MONTHS.map((m, i) => (
              <SelectItem key={m} value={m} className="text-xs">
                {m} {i === currentMonthIdx && "← now"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {outlook.map((item) => {
        const cfg = INTENSITY_CONFIG[item.intensity];
        const Icon = cfg.icon;
        return (
          <div key={item.id} className="rounded-lg border border-border p-3 hover:bg-muted/30 transition-colors">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2 flex-1 min-w-[12rem]">
                <Icon className={`h-4 w-4 mt-0.5 flex-shrink-0 ${cfg.colorClass}`} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{item.region}</p>
                  <p className="text-xs font-medium mt-0.5">{item.advice}</p>
                  <p className="text-xs text-muted-foreground mt-1">{item.details}</p>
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
        Usual weather and road patterns, not a forecast. Pick a month to plan ahead.
      </p>
    </div>
  );
};

export default SeasonalOutlookTab;
