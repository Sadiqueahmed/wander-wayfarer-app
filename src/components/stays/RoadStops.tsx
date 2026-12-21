/**
 * RoadStops (Stays S1): /stays with no filters, as the Tawang road. Each stop
 * is a card in riding order: a banner (our own place photo, or a drawn ridge
 * when we have none, never a stay's photo) with km, height and why riders
 * stop there; then rider-checked hosts first, the district list after, as
 * two-line rows with WhatsApp and Call. "N more" opens the rest in place.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bike, Check, MapPin, MessageCircle, Phone, ShowerHead, Signal, SignalMedium, SignalZero } from "lucide-react";
import type { Stay } from "@/types/stay";
import type { RoadStop, StopGroup } from "@/data/roads";
import { riderChecked, shortName } from "@/data/roads";
import { listingPath } from "@/lib/listings/stays";
import { useContactHost } from "@/hooks/useEnquiries";
import { cn } from "@/lib/utils";
import { useOnline } from "@/hooks/useOnline";
import type { Road } from "@/data/roads";
import type { SavedLows } from "@/lib/roadLows";
import { lowAt, lowClass, stopAnchor } from "@/lib/roadView";
import { AltitudeProfile } from "./RoadProfile";
import AskHostSheet from "./AskHostSheet";

/** Rows shown before "N more": a short card keeps the road readable. */
const FIRST_CHECKED = 4;
const FIRST_LISTED = 4;


/** A drawn ridge for a stop with no photo of its own. Seeded so each stop keeps its shape. */
export const Ridge = ({ seed }: { seed: number }) => {
  const peaks = (n: number, base: number, amp: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * 400;
      const y = base - Math.abs(Math.sin((i + seed) * 1.7) * amp) - (i % 2 ? amp * 0.35 : 0);
      pts.push(`${x.toFixed(0)},${y.toFixed(0)}`);
    }
    return `0,200 ${pts.join(" ")} 400,200`;
  };
  return (
    <svg viewBox="0 0 400 200" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <rect width="400" height="200" className="fill-[hsl(30_30%_86%)] dark:fill-[hsl(25_18%_16%)]" />
      <polygon points={peaks(5, 150, 60)} className="fill-[hsl(25_35%_68%)] dark:fill-[hsl(25_25%_26%)]" />
      <polygon points={peaks(7, 180, 45)} className="fill-[hsl(22_45%_45%)] dark:fill-[hsl(22_35%_32%)]" />
    </svg>
  );
};

function Facts({ stay }: { stay: Stay }) {
  if (!riderChecked(stay)) {
    return (
      <span className="inline-flex items-center gap-1">
        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
        {stay.village}
      </span>
    );
  }
  // short: icon only from sm up, where two hosts share a line (the label stays for screen readers).
  const facts: { icon: React.ElementType; label: string; short?: boolean }[] = [];
  if (stay.has_bike_parking) facts.push({ icon: Bike, label: "Parking" });
  if (stay.has_hot_water) facts.push({ icon: ShowerHead, label: "Hot water" });
  if (stay.network_reliability === "good") facts.push({ icon: Signal, label: "Signal", short: true });
  else if (stay.network_reliability === "patchy") facts.push({ icon: SignalMedium, label: "Weak signal", short: true });
  else if (stay.network_reliability === "none") facts.push({ icon: SignalZero, label: "No signal", short: true });
  if (facts.length === 0) facts.push({ icon: MapPin, label: stay.village });
  return (
    <>
      {facts.map(({ icon: Icon, label, short }, i) => (
        <span key={label} className="inline-flex items-center gap-1 sm:ml-1.5 sm:first:ml-0">
          {i > 0 && <span aria-hidden="true" className="mr-1 text-border sm:hidden">·</span>}
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          <span className={short ? "sm:sr-only" : undefined}>{label}</span>
        </span>
      ))}
    </>
  );
}

/** One host on two lines: the name (opens the stay), then what riders checked; WhatsApp and Call on the right. */
export function HostRow({ stay }: { stay: Stay }) {
  const { phone, whatsapp, onCall } = useContactHost(stay);
  // WhatsApp opens Ask the host (S3); mounted only while open, so a long list stays light.
  const [asking, setAsking] = useState(false);
  const name = shortName(stay.name);
  // No signal: WhatsApp still opens (it sends once back online) but steps back; Call is what works.
  const online = useOnline();
  return (
    <li className="flex min-h-[4.25rem] items-center gap-3 border-t border-border px-3.5 py-2.5" data-testid="host-row">
      <Link to={listingPath(stay)} className="min-w-0 flex-1">
        <span className="block truncate text-[0.95rem] font-semibold text-foreground">{name}</span>
        <span className="mt-0.5 flex items-center gap-1 overflow-hidden whitespace-nowrap text-xs text-muted-foreground">
          <Facts stay={stay} />
        </span>
      </Link>
      <span className="flex shrink-0 gap-2">
        {whatsapp && (
          <button
            type="button"
            onClick={() => setAsking(true)}
            aria-label={online ? `WhatsApp ${name}` : `WhatsApp ${name} (sends when you're back online)`}
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-full hover:opacity-90 desk:h-10 desk:w-10",
              online ? "bg-forest text-forest-foreground" : "bg-muted text-muted-foreground",
            )}
          >
            <MessageCircle className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
          </button>
        )}
        {phone && (
          <a
            href={`tel:+${phone}`}
            onClick={onCall}
            aria-label={`Call ${name}`}
            className="flex h-11 w-11 items-center justify-center rounded-full desk:h-10 desk:w-10 bg-secondary text-secondary-foreground hover:opacity-90"
          >
            <Phone className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
          </a>
        )}
      </span>
      {asking && <AskHostSheet stay={stay} open onOpenChange={setAsking} />}
    </li>
  );
}

function Banner({ stop, index, count, low }: { stop: RoadStop; index: number; count: number; low: number | null }) {
  return (
    <div className="relative h-48 overflow-hidden text-white sm:h-52">
      {stop.photo ? <img src={stop.photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <Ridge seed={index + 2} />}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent from-30% to-black/85" aria-hidden="true" />
      <span className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs font-bold tabular-nums backdrop-blur">
        {count} {count === 1 ? "stay" : "stays"}
      </span>
      <div className="absolute inset-x-3.5 bottom-3">
        <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.08em] text-amber-300 tabular-nums">km {stop.km}</p>
        <h3 className="mt-0.5 font-display text-[1.6rem] leading-[1.05] text-white">{stop.name}</h3>
        <p className="mt-0.5 text-[0.82rem] text-white/90">{stop.note}</p>
        <p className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-white/20 px-2.5 py-1 tabular-nums backdrop-blur">{stop.altM.toLocaleString("en-IN")} m</span>
          {low != null && <span className="rounded-full bg-white/20 px-2.5 py-1 tabular-nums backdrop-blur">Tonight {low}°C</span>}
          {stop.extra && <span className="rounded-full bg-white/20 px-2.5 py-1 backdrop-blur">{stop.extra}</span>}
        </p>
      </div>
    </div>
  );
}

const Label = ({ ok, children, note }: { ok?: boolean; children: React.ReactNode; note: string }) => (
  <p className={cn("flex flex-wrap items-baseline gap-x-2 px-3.5 pb-1.5 pt-3 text-[0.7rem] font-bold uppercase tracking-[0.08em]", ok ? "text-forest" : "text-muted-foreground")}>
    <span className="inline-flex items-center gap-1">
      {ok && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
      {children}
    </span>
    <span className="text-xs font-medium normal-case tracking-normal text-muted-foreground">{note}</span>
  </p>
);

function StopCard({ group, index, low }: { group: StopGroup; index: number; low: number | null }) {
  const [open, setOpen] = useState(false);
  const { stop, checked, listed } = group;
  const total = checked.length + listed.length;
  // Checked hosts first; the district list only fills in when nobody's checked yet.
  const showChecked = open ? checked : checked.slice(0, FIRST_CHECKED);
  const showListed = open ? listed : checked.length ? [] : listed.slice(0, FIRST_LISTED);
  const hidden = total - showChecked.length - showListed.length;
  const id = `${stopAnchor(index)}-title`;
  return (
    <section
      id={stopAnchor(index)}
      aria-labelledby={id}
      // Clear of the top bar and the stop strip when jumped to.
      className="scroll-mt-32 overflow-hidden rounded-2xl border border-border bg-card lg:scroll-mt-24"
      data-testid="road-stop"
    >
      <h3 id={id} className="sr-only">
        {stop.name}, km {stop.km}
      </h3>
      <Banner stop={stop} index={index} count={total} low={low} />
      {showChecked.length > 0 && (
        <>
          <Label ok note="parking, hot water, signal confirmed">
            Rider-checked
          </Label>
          <ul className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 sm:[&>li:nth-child(odd)]:border-r">
            {showChecked.map((s) => (
              <HostRow key={s.id} stay={s} />
            ))}
          </ul>
        </>
      )}
      {showListed.length > 0 && (
        <>
          <Label note="call to ask about parking">District list</Label>
          <ul className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 sm:[&>li:nth-child(odd)]:border-r">
            {showListed.map((s) => (
              <HostRow key={s.id} stay={s} />
            ))}
          </ul>
        </>
      )}
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex min-h-12 w-full items-center justify-between border-t border-border px-3.5 text-left text-sm font-semibold text-primary hover:bg-muted"
        >
          <span>
            {hidden} more in {stop.name}
            {checked.length > 0 && listed.length > 0 && ` · ${listed.length} from the district list`}
          </span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </section>
  );
}

/** Desktop, beside the road: the stops at a glance, then what the badges mean. */
export const RoadPanel = ({ groups, road, lows }: { groups: StopGroup[]; road: Road; lows: SavedLows | null | undefined }) => (
  <div className="flex flex-col gap-4" data-testid="road-panel">
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="text-xs font-bold uppercase tracking-[0.09em] text-primary">The {road.name}</p>
      <h3 className="mt-1 font-display text-xl text-foreground">
        {road.from} → {road.to}
      </h3>
      <div className="mt-3">
        <AltitudeProfile road={road} height={110} />
      </div>
      <ol className="mt-3 grid gap-0.5 text-sm">
        <li className="flex justify-between rounded-lg px-2.5 py-2 text-muted-foreground">
          <span>{road.from}</span>
          <span className="tabular-nums">km 0</span>
        </li>
        {groups.map((g, i) => {
          const n = g.checked.length + g.listed.length;
          return (
            <li key={g.stop.name}>
              <a href={`#${stopAnchor(i)}`} className="flex justify-between gap-3 rounded-lg px-2.5 py-2 text-foreground hover:bg-muted">
                <span className="font-medium">{g.stop.name}</span>
                <span className="tabular-nums text-muted-foreground">
                  {n} {n === 1 ? "stay" : "stays"} · {g.stop.altM.toLocaleString("en-IN")} m
                  {lowAt(lows, i) != null && (
                    <>
                      {" · "}
                      <span className={lowClass}>{lowAt(lows, i)}°</span>
                    </>
                  )}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </div>
    <div className="grid gap-3 rounded-2xl border border-border bg-card p-5 text-[0.82rem] text-muted-foreground">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-forest/10 px-2.5 py-0.5 text-xs font-semibold text-forest">
          <Check className="h-3 w-3" aria-hidden="true" />
          Rider-checked
        </span>
        <b className="mt-1.5 block text-sm text-foreground">Parking, hot water or signal confirmed</b>
        by riders or by our call to the host.
      </div>
      <div>
        <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">District list</span>
        <b className="mt-1.5 block text-sm text-foreground">From the district's official homestay list</b>
        Real hosts with real numbers. Call to ask about parking.
      </div>
    </div>
  </div>
);

const RoadStops = ({ groups, lows }: { groups: StopGroup[]; lows: SavedLows | null | undefined }) => (
  <div className="flex flex-col gap-5 sm:gap-6">
    {groups.map((g, i) =>
      g.checked.length + g.listed.length > 0 ? <StopCard key={g.stop.name} group={g} index={i} low={lowAt(lows, i)} /> : null,
    )}
  </div>
);

export default RoadStops;
