/**
 * OfflineTrips (/offline): trips saved to this device with "Save offline".
 * Reads only from IndexedDB, and the page is precached by the service worker,
 * so it works with zero signal.
 */
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Phone,
  MessageCircle,
  Download,
  Trash2,
  WifiOff,
  Wifi,
  Mountain,
  Sunset,
  AlertTriangle,
  PartyPopper,
  FileCheck,
  Moon,
  Navigation,
  Loader2,
  Route as RouteIcon,
} from "lucide-react";
import Header from "@/components/Header";
import SEO from "@/components/SEO";
import { useOnline } from "@/hooks/useOnline";
import { deletePack, getPack, listPacks } from "@/lib/offline/store";
import { useQueryClient } from "@tanstack/react-query";
import SaveMapButton from "@/components/road/SaveMapButton";
import { Button } from "@/components/ui/button";
import { isNative } from "@/lib/native/platform";
import { cn } from "@/lib/utils";
import { mbText, offlineMapKeys, useDeleteMap, useSavedMaps } from "@/hooks/useOfflineMap";
import type { OfflinePack, OfflinePackSummary, PackAlert, PackStop } from "@/lib/offline/pack";
import { downloadGpx, gpxFilename } from "@/lib/route-intel/gpx";
import { SectionLoader } from "@/components/ui/spinner";

const INK = "hsl(var(--foreground))";
const MUTED = "hsl(var(--muted-foreground))";
const FAINT = "hsl(var(--border))";
const AMBER = "hsl(var(--brand))";

const fmtDur = (min: number) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, "0")}m`;
const fmtKm = (km: number) => `${Math.round(km).toLocaleString("en-IN")} km`;
const fmtSaved = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const telDigits = (p: string) => p.replace(/[^0-9+]/g, "");

/* ─── Route sketch (drawn from the saved geometry; no map tiles needed) ─── */
function RouteSketch({ sketch, stops }: { sketch: OfflinePack["sketch"]; stops: PackStop[] }) {
  const W = 360;
  const H = 220;
  const PAD = 18;
  const pts = [...sketch, ...stops];
  if (pts.length < 2) return null;
  const lats = pts.map((p) => p.lat);
  const lngs = pts.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  // Equirectangular with latitude correction, fitted to the box, aspect preserved.
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = Math.max(1e-6, (maxLng - minLng) * k);
  const spanY = Math.max(1e-6, maxLat - minLat);
  const scale = Math.min((W - 2 * PAD) / spanX, (H - 2 * PAD) / spanY);
  const offX = (W - spanX * scale) / 2;
  const offY = (H - spanY * scale) / 2;
  const x = (lng: number) => offX + (lng - minLng) * k * scale;
  const y = (lat: number) => H - (offY + (lat - minLat) * scale);
  const d = sketch.map((p, i) => `${i ? "L" : "M"}${x(p.lng).toFixed(1)},${y(p.lat).toFixed(1)}`).join("");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto rounded-xl" style={{ background: "hsl(var(--muted))" }} role="img" aria-label="Route sketch">
      <path d={d} fill="none" stroke={AMBER} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      {stops.map((s, i) => {
        const cx = x(s.lng);
        const cy = y(s.lat);
        const right = cx < W * 0.6;
        return (
          <g key={i}>
            <circle cx={cx} cy={cy} r={s.kind === "start" || s.kind === "end" ? 5.5 : 4} fill={s.kind === "night_halt" ? INK : "#FFFFFF"} stroke={INK} strokeWidth={2} />
            <text x={cx + (right ? 11 : -11)} y={cy + 4} fontSize="11" fill={INK} textAnchor={right ? "start" : "end"} fontWeight={s.kind === "start" || s.kind === "end" ? 600 : 400}>
              {s.name.replace(/^Night halt:\s*/, "").split(",")[0]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const ALERT_ICON: Record<PackAlert["tone"], React.ElementType> = { serious: Mountain, warning: AlertTriangle, info: PartyPopper };
const ALERT_COLOR: Record<PackAlert["tone"], string> = { serious: "hsl(var(--danger))", warning: "hsl(var(--primary))", info: "hsl(var(--river))" };

function Section({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: MUTED }}>
        <Icon className="h-3.5 w-3.5" /> {title}
      </h2>
      {children}
    </section>
  );
}

function PackView({ pack, onDelete }: { pack: OfflinePack; onDelete: () => void }) {
  return (
    <article className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl text-foreground sm:text-3xl">{pack.title}</h1>
        <p className="text-xs font-mono tabular-nums" style={{ color: MUTED }}>
          {fmtKm(pack.distanceKm)} · {fmtDur(pack.durationMin)} driving · {pack.vehicle}
          {pack.roads && ` · ${pack.roads}`}
        </p>
        <p className="text-xs" style={{ color: MUTED }}>Saved {fmtSaved(pack.savedAt)}</p>
      </header>

      {/* Emergency first: it's what you need when things go wrong. */}
      <div className="grid grid-cols-2 gap-2">
        {pack.emergency.map((e) => (
          <a
            key={e.number}
            href={`tel:${e.number}`}
            className="rounded-xl p-3 flex flex-col gap-0.5"
            style={{ background: "hsl(var(--danger))", color: "#FFFFFF" }}
          >
            <span className="flex items-center gap-1.5 text-lg font-bold font-mono">
              <Phone className="h-4 w-4" /> {e.number}
            </span>
            <span className="text-xs leading-tight opacity-90">{e.label}</span>
          </a>
        ))}
      </div>

      <RouteSketch sketch={pack.sketch} stops={pack.stops} />
      <SaveMapButton owner={pack.id} line={pack.sketch} />

      <Section title="Stops" icon={Navigation}>
        <ol className="rounded-xl bg-card text-sm" style={{ border: `1px solid ${FAINT}` }}>
          {pack.stops.map((s, i) => (
            <li key={i} className="flex items-center gap-2 px-3 py-2" style={{ borderTop: i ? `1px solid ${FAINT}` : undefined }}>
              {s.kind === "night_halt" ? <Moon className="h-3.5 w-3.5 shrink-0" style={{ color: AMBER }} /> : <span className="w-3.5 text-center text-xs font-mono" style={{ color: MUTED }}>{i + 1}</span>}
              <span style={{ color: INK }}>{s.name}</span>
              <span className="ml-auto text-xs font-mono tabular-nums" style={{ color: MUTED }}>
                {s.lat.toFixed(4)}, {s.lng.toFixed(4)}
              </span>
            </li>
          ))}
        </ol>
      </Section>

      {pack.alerts.length > 0 && (
        <Section title="Warnings" icon={AlertTriangle}>
          <div className="space-y-2">
            {pack.alerts.map((a, i) => {
              const Icon = ALERT_ICON[a.tone];
              return (
                <div key={i} className="rounded-xl bg-card p-3" style={{ border: `1px solid ${ALERT_COLOR[a.tone]}33` }}>
                  <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: ALERT_COLOR[a.tone] }}>
                    <Icon className="h-4 w-4 shrink-0" /> {a.title}
                  </p>
                  {a.detail && <p className="mt-1 text-xs leading-relaxed" style={{ color: INK }}>{a.detail}</p>}
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {pack.days.length > 0 && (
        <Section title="Day plan" icon={Sunset}>
          <table className="w-full text-xs bg-card rounded-xl overflow-hidden" style={{ border: `1px solid ${FAINT}` }}>
            <thead>
              <tr className="text-xs uppercase tracking-wider" style={{ color: MUTED }}>
                <th className="text-left font-medium px-3 py-2">Day</th>
                <th className="text-right font-medium px-2 py-2">Drive</th>
                <th className="text-right font-medium px-2 py-2">Sleep at</th>
                <th className="text-right font-medium px-3 py-2">Leave by</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {pack.days.map((d) => (
                <tr key={d.day} style={{ borderTop: `1px solid ${FAINT}`, color: d.flagged ? "hsl(var(--danger))" : INK }}>
                  <td className="px-3 py-2">
                    Day {d.day}
                    <div className="text-xs" style={{ color: MUTED }}>km {d.fromKm}–{d.toKm}</div>
                  </td>
                  <td className="text-right px-2 py-2">{fmtDur(d.driveMin)}</td>
                  <td className="text-right px-2 py-2">{d.sleepElevM.toLocaleString("en-IN")} m</td>
                  <td className="text-right px-3 py-2">{d.leaveBy ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {pack.permits.length > 0 && (
        <Section title="Permits" icon={FileCheck}>
          <p className="text-sm rounded-xl bg-card p-3" style={{ border: `1px solid ${FAINT}`, color: INK }}>
            Permits needed for <strong>{pack.permits.join(", ")}</strong>. Carry printed copies, because checkposts often have no signal.
          </p>
        </Section>
      )}

      <Section title="Contacts along the route" icon={Phone}>
        {pack.contacts.length === 0 ? (
          <p className="text-xs" style={{ color: MUTED }}>No verified contacts along this route yet.</p>
        ) : (
          <ul className="space-y-2">
            {pack.contacts.map((c, i) => (
              <li key={i} className="rounded-xl bg-card p-3 flex items-center gap-3" style={{ border: `1px solid ${FAINT}` }}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate" style={{ color: INK }}>{c.name}</p>
                  <p className="text-xs truncate" style={{ color: MUTED }}>{[c.place, c.note].filter(Boolean).join(" · ")}</p>
                </div>
                {c.phone && (
                  <a href={`tel:${telDigits(c.phone)}`} className="h-9 w-9 rounded-lg flex items-center justify-center" style={{ background: INK, color: "hsl(var(--paper))" }} aria-label={`Call ${c.name}`}>
                    <Phone className="h-4 w-4" />
                  </a>
                )}
                {c.whatsapp && (
                  <a href={`https://wa.me/${telDigits(c.whatsapp).replace("+", "")}`} className="h-9 w-9 rounded-lg flex items-center justify-center" style={{ background: "hsl(var(--safe))", color: "#FFFFFF" }} aria-label={`WhatsApp ${c.name}`}>
                    <MessageCircle className="h-4 w-4" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {pack.directions.length > 0 && (
        <details className="rounded-xl bg-card" style={{ border: `1px solid ${FAINT}` }}>
          <summary className="cursor-pointer px-3 py-2.5 text-sm font-medium flex items-center gap-2" style={{ color: INK }}>
            <RouteIcon className="h-4 w-4" /> Turn-by-turn directions ({pack.directions.length} steps)
          </summary>
          <ol className="px-3 pb-3 space-y-1.5 text-xs">
            {pack.directions.map((d, i) => (
              <li key={i} className="flex gap-2" style={{ color: INK }}>
                <span className="font-mono tabular-nums w-6 shrink-0 text-right" style={{ color: MUTED }}>{i + 1}.</span>
                <span className="flex-1">{d.text}</span>
                {d.distanceKm >= 0.1 && (
                  <span className="font-mono tabular-nums shrink-0" style={{ color: MUTED }}>{d.distanceKm.toFixed(1)} km</span>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}

      <div className="flex flex-wrap gap-2 pb-8">
        <button
          onClick={() => downloadGpx(pack.gpx, gpxFilename(pack.title))}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium bg-card"
          style={{ color: INK, border: `1px solid ${FAINT}` }}
        >
          <Download className="h-3.5 w-3.5" /> GPX file
        </button>
        <button
          onClick={onDelete}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium"
          style={{ color: "hsl(var(--danger))" }}
        >
          <Trash2 className="h-3.5 w-3.5" /> Remove from this device
        </button>
      </div>
    </article>
  );
}

/** Maps saved for group rides (P11.4) aren't tied to a trip here, so they get one line to clear them. */
function RideMaps() {
  const maps = useSavedMaps();
  const del = useDeleteMap();
  const rides = (maps.data ?? []).filter((m) => m.id.startsWith("ride:"));
  if (rides.length === 0) return null;
  const bytes = rides.reduce((a, m) => a + m.bytes, 0);
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-card p-4 text-sm" style={{ border: `1px solid ${FAINT}` }}>
      <p style={{ color: MUTED }}>
        Maps saved for {rides.length} group ride{rides.length === 1 ? "" : "s"} ({mbText(bytes)})
      </p>
      <button
        type="button"
        disabled={del.isPending}
        onClick={async () => {
          if (!window.confirm("Remove the maps saved for group rides from this device?")) return;
          for (const m of rides) await del.mutateAsync(m.id);
        }}
        className="shrink-0 inline-flex items-center gap-1.5 text-sm font-medium min-h-11 px-2"
        style={{ color: "hsl(var(--danger))" }}
      >
        {del.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Remove
      </button>
    </div>
  );
}

const OfflineTrips = () => {
  const qc = useQueryClient();
  const online = useOnline();
  const [params, setParams] = useSearchParams();
  const app = isNative();
  const openId = params.get("pack");
  const [packs, setPacks] = useState<OfflinePackSummary[] | null>(null);
  const [pack, setPack] = useState<OfflinePack | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    listPacks().then(setPacks).catch((e: Error) => setError(e.message));
  }, []);

  useEffect(refresh, [refresh]);

  useEffect(() => {
    if (!openId) {
      setPack(null);
      return;
    }
    getPack(openId)
      .then((p) => setPack(p ?? null))
      .catch((e: Error) => setError(e.message));
  }, [openId]);

  const remove = async (id: string) => {
    if (!window.confirm("Remove this trip from this device?")) return;
    await deletePack(id);
    void qc.invalidateQueries({ queryKey: offlineMapKeys.all });
    setParams({});
    refresh();
  };

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      <SEO title="Offline trips — Ridgeloom" description="Trips saved to this device for use without signal." />
      <Header />
      <div className={cn("mx-auto max-w-2xl space-y-5 px-4 pb-10", app ? "pt-[4.5rem]" : "pt-24")}>
        <div className="flex items-center justify-between gap-3">
          {openId ? (
            // In the app the bar's back arrow does this (one back per screen).
            <button onClick={() => setParams({})} className={cn("inline-flex min-h-11 items-center gap-1.5 text-sm", app && "invisible")} style={{ color: MUTED }}>
              <ArrowLeft className="h-4 w-4" /> All offline trips
            </button>
          ) : (
            // One title per screen in the app (R1.61b): the bar says Offline trips.
            <h1 className={cn("font-display text-2xl text-foreground", app && "sr-only")}>Offline trips</h1>
          )}
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium"
            style={online ? { background: "hsl(var(--safe) / 0.1)", color: "hsl(var(--safe))" } : { background: "hsl(var(--danger) / 0.1)", color: "hsl(var(--danger))" }}
          >
            {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />} {online ? "Online" : "No signal: showing saved data"}
          </span>
        </div>

        {error && <p className="text-sm rounded-xl p-3 bg-card" style={{ color: "hsl(var(--danger))", border: `1px solid ${FAINT}` }}>{error}</p>}

        {openId ? (
          pack ? (
            <PackView pack={pack} onDelete={() => remove(pack.id)} />
          ) : packs === null ? (
            <SectionLoader label="Loading saved trips…" />
          ) : (
            <p className="text-sm" style={{ color: MUTED }}>This trip isn't saved on this device.</p>
          )
        ) : packs === null ? (
          <SectionLoader label="Loading saved trips…" />
        ) : packs.length === 0 ? (
          <div className="text-center py-14 space-y-3">
            <WifiOff className="h-8 w-8 mx-auto" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-base font-semibold" style={{ color: INK }}>No trips saved on this phone yet</p>
            <p className="text-sm max-w-xs mx-auto" style={{ color: MUTED }}>
              Plan a route, then tap <strong>Save offline</strong>. The route, day plan, warnings and contacts open here
              with no signal.
            </p>
            <Button asChild className="h-12 rounded-xl px-6">
              <Link to="/plan">Plan a trip</Link>
            </Button>
          </div>
        ) : (
          <ul className="space-y-2">
            {packs.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => setParams({ pack: p.id })}
                  className="w-full text-left rounded-xl bg-card p-4 transition-shadow hover:shadow-md"
                  style={{ border: `1px solid ${FAINT}` }}
                >
                  <p className="font-semibold text-sm" style={{ color: INK }}>{p.title}</p>
                  <p className="text-xs mt-0.5" style={{ color: MUTED }}>{p.from} → {p.to}</p>
                  <p className="text-xs font-mono tabular-nums mt-1.5" style={{ color: MUTED }}>
                    {fmtKm(p.distanceKm)} · {fmtDur(p.durationMin)} · saved {fmtSaved(p.savedAt)}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!openId && <RideMaps />}
      </div>
    </div>
  );
};

export default OfflineTrips;
