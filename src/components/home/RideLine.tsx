/**
 * The ride drawn as a line (R1.45h): "Shillong ● - - 50 km - - ☕". Used on the
 * Home cafe pick and ticket rows. Screen readers get one phrase instead.
 */
import { Coffee } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  fromName: string;
  km: number;
  tone?: "default" | "light";
  className?: string;
}

const RideLine = ({ fromName, km, tone = "default", className }: Props) => {
  const light = tone === "light";
  const from = fromName === "you" ? "You" : fromName;
  return (
    <p
      className={cn("flex min-w-0 items-center gap-1.5 text-xs", light ? "text-white/85" : "text-muted-foreground", className)}
      aria-label={`${km} km from ${fromName}`}
    >
      <span className="min-w-0 shrink truncate" aria-hidden="true">
        {from}
      </span>
      <span
        className={cn("h-2 w-2 shrink-0 rounded-full border-2", light ? "border-white/85" : "border-muted-foreground")}
        aria-hidden="true"
      />
      <span className="relative flex min-w-8 flex-1 items-center" aria-hidden="true">
        <span className={cn("w-full border-t border-dashed", light ? "border-white/50" : "border-border")} />
        <span
          className={cn(
            "absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 font-mono text-[0.75rem] leading-none tabular-nums",
            light ? "bg-espresso/70 text-white" : "bg-card text-foreground",
          )}
        >
          {km} km
        </span>
      </span>
      <Coffee className={cn("h-4 w-4 shrink-0", light ? "text-amber-300" : "text-brand")} aria-hidden="true" />
    </p>
  );
};

export default RideLine;
