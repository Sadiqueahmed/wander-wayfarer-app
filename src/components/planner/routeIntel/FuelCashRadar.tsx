import { Banknote, CheckCircle2, Fuel, Info, Loader2 } from "lucide-react";
import { GAP_WARN_KM, describeGap, type ScarcityResult } from "@/lib/route-intel/scarcity";
import Alert from "./Alert";
import { FAINT, INK, MUTED } from "./theme";

/* ─── Last fuel & cash radar ─── */

export default function FuelCashRadar({ isLoading, error, result }: { isLoading: boolean; error: unknown; result: ScarcityResult | null }) {
  return (
    <div className="space-y-2.5 pt-4" style={{ borderTop: `1px solid ${FAINT}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 className="text-sm font-semibold" style={{ color: INK }}>
          Fuel &amp; cash
        </h4>
        {result && (
          <p className="text-[11px] font-mono tabular-nums" style={{ color: MUTED }}>
            {result.fuelCount} pumps · {result.atmCount} ATMs within 2 km
          </p>
        )}
      </div>

      {isLoading && (
        <p className="flex items-center gap-2 text-xs py-2" style={{ color: MUTED }}>
          <Loader2 className="h-4 w-4 animate-spin" /> Finding fuel stations and ATMs along the route…
        </p>
      )}

      {!!error && !isLoading && (
        <p className="flex items-start gap-2 text-xs rounded-lg p-3" style={{ background: "hsl(var(--foreground) / 0.04)", color: MUTED }}>
          <Info className="h-4 w-4 shrink-0" />
          Couldn't check fuel and ATMs along this route right now. Fill up and carry cash before hill sections.
        </p>
      )}

      {result &&
        (result.gaps.length === 0 ? (
          <p className="flex items-center gap-2 text-xs" style={{ color: "hsl(var(--safe))" }}>
            <CheckCircle2 className="h-4 w-4 shrink-0" /> Fuel and ATMs at least every {GAP_WARN_KM.fuel} km on this route.
          </p>
        ) : (
          result.gaps.map((g) => {
            const { title, detail } = describeGap(g);
            return (
              <Alert key={`${g.kind}-${Math.round(g.fromKm)}`} tone={g.tone} icon={g.kind === "fuel" ? Fuel : Banknote} title={title}>
                <p>{detail}</p>
              </Alert>
            );
          })
        ))}

      {result && (
        <p className="text-[10px] leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
          From Mapbox place listings within 2 km of the road. Small pumps and ATMs can be missing, and pumps in remote
          areas sometimes run dry, so top up whenever you can.
        </p>
      )}
    </div>
  );
}
