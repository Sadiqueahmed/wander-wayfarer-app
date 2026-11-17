import { useQuery } from "@tanstack/react-query";
import { SectionLoader } from "@/components/ui/spinner";
import { supabase } from "@/integrations/supabase/client";
import { usageLines, utcDay, type UsageLine } from "@/lib/spend/usage";

const INK = "hsl(var(--foreground))";
const MUTED = "hsl(var(--muted-foreground))";

function barColor(share: number) {
  if (share >= 1) return "hsl(var(--danger))";
  if (share >= 0.8) return "hsl(var(--brand))";
  return "hsl(var(--foreground) / 0.35)";
}

function Line({ l }: { l: UsageLine }) {
  return (
    <li className="space-y-1.5 py-3">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span style={{ color: INK }}>
          {l.label} <span className="text-xs" style={{ color: MUTED }}>· {l.provider}</span>
        </span>
        <span className="shrink-0 font-mono text-xs tabular-nums" style={{ color: l.share >= 1 ? "hsl(var(--danger))" : MUTED }}>
          {l.today} / {l.cap} today
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full"
        style={{ background: "hsl(var(--foreground) / 0.08)" }}
        role="meter"
        aria-label={`${l.label} today`}
        aria-valuemin={0}
        aria-valuemax={l.cap}
        aria-valuenow={l.today}
      >
        <div className="h-full rounded-full" style={{ width: `${Math.round(l.share * 100)}%`, background: barColor(l.share) }} />
      </div>
      <p className="text-xs" style={{ color: MUTED }}>
        {l.week} in the last 7 days{l.share >= 1 && " · paused until 05:30 IST"}
      </p>
    </li>
  );
}

/** Today's calls to each paid service against its site-wide daily cap. */
export default function UsageSection() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "api-usage"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_api_usage", { p_days: 7 });
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: 60_000,
  });

  if (isLoading) return <SectionLoader className="py-12" />;
  if (error) {
    return (
      <p className="rounded-2xl py-12 text-center text-sm" style={{ color: MUTED, border: "1px dashed hsl(var(--foreground) / 0.15)" }}>
        Couldn't load: {error instanceof Error ? error.message : "unknown error"}
      </p>
    );
  }

  const lines = usageLines(data ?? [], utcDay());
  return (
    <section className="rounded-2xl bg-card p-4 sm:p-5" style={{ border: "1px solid hsl(var(--foreground) / 0.08)" }}>
      <p className="text-sm" style={{ color: MUTED }}>
        Each paid service stops for everyone once it reaches its daily cap, so a busy day can't run up a bill. The day
        resets at 05:30 IST. You get a Sentry email at 80% and at the cap. These are the default caps; a
        GLOBAL_DAILY_CAPS secret can change them (see docs/spend-caps.md).
      </p>
      <ul className="mt-2 divide-y" style={{ borderColor: "hsl(var(--foreground) / 0.08)" }}>
        {lines.map((l) => (
          <Line key={l.fn} l={l} />
        ))}
      </ul>
    </section>
  );
}
