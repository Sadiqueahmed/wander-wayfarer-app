import { useState } from "react";
import { Camera, Droplets, Info, Loader2, MountainSnow, Trees, Users, Waves } from "lucide-react";
import { SCENIC_LABELS, type ScenicKind, type ScenicSpot } from "@/lib/route-intel/scenic";
import { AMBER, FAINT, INK, MUTED } from "./theme";

/* ─── Scenic pull-overs & photo spots ─── */

const SCENIC_ICONS: Record<ScenicKind, typeof Camera> = {
  viewpoint: Camera,
  waterfall: Droplets,
  lake: Waves,
  pass: MountainSnow,
  valley: Trees,
};

const SCENIC_PREVIEW = 8;

export default function ScenicStops({ isLoading, error, spots }: { isLoading: boolean; error: unknown; spots: ScenicSpot[] | null }) {
  const [showAll, setShowAll] = useState(false);
  const shown = spots ? (showAll ? spots : spots.slice(0, SCENIC_PREVIEW)) : [];
  return (
    <div className="space-y-2.5 pt-4" style={{ borderTop: `1px solid ${FAINT}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 className="text-sm font-semibold" style={{ color: INK }}>
          Scenic stops
        </h4>
        {spots && spots.length > 0 && (
          <p className="text-[11px] font-mono tabular-nums" style={{ color: MUTED }}>
            {spots.length} beside the road · pinned on the map
          </p>
        )}
      </div>

      {isLoading && (
        <p className="flex items-center gap-2 text-xs py-2" style={{ color: MUTED }}>
          <Loader2 className="h-4 w-4 animate-spin" /> Finding viewpoints and waterfalls along the route…
        </p>
      )}

      {!!error && !isLoading && (
        <p className="flex items-start gap-2 text-xs rounded-lg p-3" style={{ background: "hsl(var(--foreground) / 0.04)", color: MUTED }}>
          <Info className="h-4 w-4 shrink-0" />
          Couldn't look up scenic spots along this route right now.
        </p>
      )}

      {spots && spots.length === 0 && (
        <p className="text-xs" style={{ color: MUTED }}>
          No listed viewpoints or waterfalls right beside this road. Local riders often know unlisted ones, so ask at your halts.
        </p>
      )}

      {shown.length > 0 && (
        <ul className="space-y-1">
          {shown.map((s) => {
            const Icon = SCENIC_ICONS[s.kind];
            const place = s.place && !s.name.toLowerCase().includes(s.place.toLowerCase()) ? s.place : null;
            return (
              <li key={s.id} className="flex items-start gap-2.5 rounded-lg px-2 py-1.5" style={{ background: "hsl(var(--foreground) / 0.025)" }}>
                <Icon className="h-4 w-4 mt-0.5 shrink-0" style={{ color: AMBER }} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate" style={{ color: INK }}>
                    {s.name}
                  </p>
                  <p className="text-[11px]" style={{ color: MUTED }}>
                    {SCENIC_LABELS[s.kind]}
                    {place ? ` · ${place}` : ""}
                    {s.source === "community" && (
                      <span className="inline-flex items-center gap-1 ml-1.5">
                        <Users className="h-3 w-3" aria-hidden />
                        {s.verified ? "Community, verified" : "Community-added, unverified"}
                      </span>
                    )}
                  </p>
                </div>
                <span className="text-[11px] font-mono tabular-nums shrink-0 pt-0.5" style={{ color: MUTED }}>
                  km {Math.round(s.alongKm)}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {spots && spots.length > SCENIC_PREVIEW && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="inline-flex min-h-10 items-center text-xs font-medium underline-offset-2 hover:underline desk:min-h-0" style={{ color: AMBER }}>
          {showAll ? "Show fewer" : `Show all ${spots.length}`}
        </button>
      )}

      {spots && spots.length > 0 && (
        <p className="text-[11px] leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
          From Mapbox place listings within 1.5 km of the road, plus waterfalls added by riders. Pull fully off the road to
          stop, and avoid halting on blind bends or below loose slopes.
        </p>
      )}
    </div>
  );
}
