/**
 * The stay page's facts (Stays S3): bike parking, hot water, signal and price
 * as a grid of four, each saying what's known or "ask the host"; and tonight's
 * low when the stay is on the road. Used by the app's stay screen and the
 * website's listing page.
 */
import { Thermometer } from "lucide-react";
import { TAWANG_ROAD } from "@/data/roads";
import { useRoadLows } from "@/hooks/useRoadLows";
import { stopOf } from "@/lib/listings/askHost";
import { stayFacts } from "@/lib/listings/stayFacts";
import { ageText } from "@/lib/roadLows";
import { lowClass } from "@/lib/roadView";
import type { Stay } from "@/types/stay";
import { cn } from "@/lib/utils";

export function StayFactsGrid({ stay }: { stay: Stay }) {
  const facts = stayFacts(stay);
  return (
    <ul className="grid grid-cols-2 gap-2" data-testid="stay-facts">
      {facts.map(({ icon: Icon, title, sub, tone }, i) => (
        <li
          key={title}
          className={cn(
            "rounded-2xl border bg-card px-3.5 py-3",
            tone === "ask" ? "border-dashed border-border" : "border-border",
            facts.length % 2 === 1 && i === facts.length - 1 && "col-span-2",
          )}
        >
          <b
            className={cn(
              "flex items-center gap-1.5 text-[0.95rem] font-semibold",
              tone === "yes" ? "text-safe" : tone === "no" ? "text-foreground" : "text-muted-foreground",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{title}</span>
          </b>
          <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">{sub}</span>
        </li>
      ))}
    </ul>
  );
}

/** Tonight's low at the stay's road stop, with why riders stop there. Hidden when there's no number. */
export function TonightCard({ stay }: { stay: Pick<Stay, "village"> }) {
  const at = stopOf(stay);
  const { data: lows } = useRoadLows(TAWANG_ROAD);
  const low = at ? (lows?.lows[at.index] ?? null) : null;
  if (!at || low == null) return null;
  const stale = Date.now() - lows!.savedAt > 3 * 60 * 60 * 1000;
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-muted/60 p-4" data-testid="stay-tonight">
      <Thermometer className="mt-0.5 h-5 w-5 shrink-0 text-sky-600 dark:text-sky-300" aria-hidden="true" />
      <p className="text-sm leading-relaxed text-muted-foreground">
        <b className="block text-[0.95rem] text-foreground">
          Tonight <span className={lowClass}>{Math.round(low)}°C</span> at {at.stop.name}
        </b>
        {at.stop.note}
        {stale && <span className="block text-xs">Forecast from {ageText(lows!.savedAt)}</span>}
      </p>
    </div>
  );
}
