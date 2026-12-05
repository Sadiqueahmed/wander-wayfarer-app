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
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-foreground">Typical for the month, by region</p>
        <Select value={selectedMonth} onValueChange={setSelectedMonth}>
          <SelectTrigger className="h-11 w-24 shrink-0 text-sm desk:h-8" aria-label="Month">
            {/* Just the month: the "← now" marker belongs in the list, and cut it off here (R1.31d). */}
            <SelectValue>{selectedMonth}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {ALL_MONTHS.map((m, i) => (
              <SelectItem key={m} value={m}>
                {m} {i === currentMonthIdx && "← now"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* One box with rows, not a card per region inside a card (R1.31d). */}
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {outlook.map((item) => {
          const cfg = INTENSITY_CONFIG[item.intensity];
          const Icon = cfg.icon;
          return (
            <li key={item.id} className="flex items-start gap-2 p-3">
              <Icon className={`mt-0.5 h-4 w-4 flex-shrink-0 ${cfg.colorClass}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">{item.region}</p>
                <p className="mt-0.5 text-xs font-medium text-foreground">{item.advice}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.details}</p>
              </div>
              <Badge variant="outline" className={`flex-shrink-0 text-xs ${cfg.badgeClass}`}>
                {cfg.label}
              </Badge>
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-muted-foreground">
        Usual weather and road patterns, not a forecast. Pick a month to plan ahead.
      </p>
    </div>
  );
};

export default SeasonalOutlookTab;
