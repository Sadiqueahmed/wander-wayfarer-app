/**
 * The Passport on /me → Trips (P8.2): one stamp per Northeast state, earned
 * by trips you mark "We made it", plus the known places those trips passed.
 */
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Flag, MapPin } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { usePassport } from "@/hooks/usePassport";
import { NE_STATES, type PassportTrip, type StateStamp } from "@/lib/passport";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];
const MAX_PLACES = 3;

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function Seal({ code, stamp }: { code: string; stamp?: StateStamp }) {
  return (
    <div
      className={`flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-dashed text-center ${
        stamp ? "rotate-[-6deg] border-primary bg-primary/5 text-primary" : "border-border bg-card text-muted-foreground/60"
      }`}
      aria-hidden="true"
    >
      <span className="font-serif text-xl font-bold leading-none">{code}</span>
      {stamp && <span className="mt-1 font-mono text-[11px] uppercase tracking-tight">{fmtDate(stamp.date)}</span>}
    </div>
  );
}

function StateCard({ name, slug, code, stamp }: { name: string; slug: string; code: string; stamp?: StateStamp }) {
  return (
    <div className={`flex flex-col rounded-2xl border p-4 ${stamp ? "bg-card shadow-sm" : "bg-muted/40"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-semibold text-foreground">{name}</h4>
          {stamp ? (
            <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
              {stamp.trips.length === 1 ? stamp.trips[0] : `${stamp.trips.length} trips`}
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-muted-foreground">Not stamped yet</p>
          )}
        </div>
        <Seal code={code} stamp={stamp} />
      </div>

      {stamp && stamp.places.length > 0 && (
        <ul className="mt-3 space-y-1 border-t pt-3 text-xs">
          {stamp.places.slice(0, MAX_PLACES).map((p) => (
            <li key={p.slug}>
              <Link to={`/explore/${p.slug}`} className="flex items-center gap-1.5 text-foreground hover:text-primary">
                <MapPin className="h-3 w-3 shrink-0 text-primary" />
                <span className="truncate">{p.name}</span>
              </Link>
            </li>
          ))}
          {stamp.places.length > MAX_PLACES && (
            <li className="text-muted-foreground">+{stamp.places.length - MAX_PLACES} more</li>
          )}
        </ul>
      )}

      {!stamp && (
        <Link to={`/explore/state/${slug}`} className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-primary">
          Plan a trip to {name.split(" ")[0]}
        </Link>
      )}
    </div>
  );
}

export const ExplorerPassport = ({ trips }: { trips: PassportTrip[] }) => {
  const { stamps, isLoading } = usePassport(trips);
  const earned = NE_STATES.filter((s) => stamps[s.code]).length;
  const places = Object.values(stamps).reduce((a, s) => a + (s?.places.length ?? 0), 0);
  const pct = Math.round((earned / NE_STATES.length) * 100);

  return (
    <section className="space-y-4" aria-labelledby="passport-title">
      <div
        className="rounded-3xl p-6 text-white shadow-xl sm:p-8"
        style={{
          background: "linear-gradient(135deg, hsl(var(--secondary)) 0%, hsl(var(--espresso)) 60%, hsl(var(--secondary)) 100%)",
          border: "1px solid hsl(var(--brand) / 0.35)",
        }}
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <h3 id="passport-title" className="font-serif text-2xl font-bold tracking-tight">
              Northeast Passport
            </h3>
            <p className="max-w-xl text-sm text-white/70">
              Tap <strong className="text-white">We made it</strong> on a finished trip. Every state its stops are in gets a
              stamp, and so does every known place within 1 km of a stop.
            </p>
          </div>
          <div className="flex shrink-0 gap-6 font-mono tabular-nums">
            <div>
              <p className="text-2xl font-bold text-primary">
                {earned}
                <span className="text-sm font-normal text-white/60"> / 8</span>
              </p>
              <p className="text-[11px] uppercase tracking-wider text-white/60">States</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-primary">{places}</p>
              <p className="text-[11px] uppercase tracking-wider text-white/60">Places</p>
            </div>
          </div>
        </div>
        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.8, ease: EASE }}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {NE_STATES.map((s) => (
            <Skeleton key={s.code} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          {earned === 0 && (
            <p className="flex items-center gap-2 rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
              <Flag className="h-4 w-4 shrink-0 text-primary" />
              No stamps yet. Finish a trip, then tap We made it on it above.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {NE_STATES.map((s) => (
              <StateCard key={s.code} {...s} stamp={stamps[s.code]} />
            ))}
          </div>
        </>
      )}
    </section>
  );
};

export default ExplorerPassport;
