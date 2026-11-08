import type { RatingSummary } from "@/lib/places";
import Stars from "./Stars";

/** Average, stars and a 5★…1★ bar chart. Renders nothing without reviews. */
const RatingBreakdown = ({ summary }: { summary: RatingSummary }) => {
  if (!summary.count || summary.average == null) return null;
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:gap-8">
      <div className="text-center sm:text-left">
        <p className="font-display text-4xl tabular-nums text-foreground">{summary.average.toFixed(1)}</p>
        <Stars value={summary.average} />
        <p className="mt-1 text-xs text-muted-foreground">
          {summary.count} review{summary.count === 1 ? "" : "s"}
        </p>
      </div>
      <dl className="flex-1 space-y-1">
        {[5, 4, 3, 2, 1].map((s) => {
          const n = summary.counts[s - 1];
          return (
            <div key={s} className="flex items-center gap-2 text-xs">
              <dt className="w-6 tabular-nums text-muted-foreground">{s}★</dt>
              <dd className="flex flex-1 items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${(n / summary.count) * 100}%` }} />
                </span>
                <span className="w-5 text-right tabular-nums text-muted-foreground">{n}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
};

export default RatingBreakdown;
