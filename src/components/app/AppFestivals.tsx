/**
 * The festival calendar in the Android app (P11.8 B4c, the 09-festivals
 * mockup). On now first, then Next up (F1), then month chips; the first festival
 * of the chosen month as a big photo card, the rest as rows. Every line is
 * real: dates from the organisers or "Usual dates" when they aren't
 * confirmed, the state's permit, and convoys only when riders have them.
 * The website keeps its calendar.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/design";
import NextUpFestival from "@/components/festival/NextUpFestival";
import PhotoCredit from "@/components/PhotoCredit";
import { useFestivalConvoyCount } from "@/hooks/useConvoys";
import { guideForState } from "@/data/stateGuides";
import { convoyCountLabel } from "@/lib/community/convoys";
import { festivalPath, festivalPhoto, groupByMonth } from "@/lib/events/calendar";
import { eventLifecycle, formatEventDates } from "@/lib/events/lifecycle";
import { NE_STATES } from "@/lib/places";
import type { NortheastEvent } from "@/types/event";
import { cn } from "@/lib/utils";


const stateLabel = (state: string) => NE_STATES.find((s) => s.value === state)?.label ?? state;

/** "Kisama Heritage Village, near Kohima · Nagaland ILP". */
const placeLine = (e: NortheastEvent) => {
  const permit = guideForState(e.state)?.permits.indians === "ilp" ? `${stateLabel(e.state)} ILP` : stateLabel(e.state);
  return [e.venue, permit].filter(Boolean).join(" · ");
};

/** "On now · till 23 Dec", "20–22 Dec", or the usual dates with a "not confirmed" pill. */
const DatePill = ({ e, onPhoto = false }: { e: NortheastEvent; onPhoto?: boolean }) => {
  const live = eventLifecycle(e) === "live_now";
  const end = new Date(`${e.end_date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  if (live) {
    return (
      <span className={cn("inline-flex h-7 items-center gap-2 rounded-full px-3 text-[0.8125rem] font-semibold text-safe", onPhoto ? "bg-black/65" : "bg-safe/15")}>
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-safe" />
        On now · till {end}
      </span>
    );
  }
  const expected = e.date_status === "expected";
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center rounded-full px-3 text-[0.8125rem] font-semibold tabular-nums",
        expected ? "bg-primary/15 text-primary" : onPhoto ? "bg-black/65 text-white" : "bg-muted text-foreground",
        onPhoto && expected && "bg-black/65",
      )}
    >
      {formatEventDates(e)}
      {expected && " · usual dates"}
    </span>
  );
};

const ConvoyLine = ({ e }: { e: NortheastEvent }) => {
  const convoys = useFestivalConvoyCount(e.id);
  if (convoys <= 0 || eventLifecycle(e) === "concluded") return null;
  return <span className="mt-2 block text-[0.8125rem] font-semibold">{convoyCountLabel(convoys, "riding")}</span>;
};

const LeadCard = ({ e }: { e: NortheastEvent }) => {
  const photo = festivalPhoto(e);
  return (
    <Link to={festivalPath(e)} className="relative block h-[260px] overflow-hidden rounded-3xl bg-card" data-testid="festival-lead">
      {photo && <img src={photo.src} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover" />}
      <span aria-hidden="true" className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(14,13,12,0) 30%, rgba(14,13,12,0.94) 100%)" }} />
      <span className="absolute left-3.5 top-3.5">
        <DatePill e={e} onPhoto />
      </span>
      <span className="absolute inset-x-4 bottom-4 text-white">
        <b className="block font-display text-2xl leading-tight">{e.name}</b>
        <small className="mt-1 block truncate text-[0.84rem] text-white/80">{placeLine(e)}</small>
        <ConvoyLine e={e} />
        {photo?.credit && <PhotoCredit photo={photo.credit} light card className="mt-2 text-[0.6875rem]" />}
      </span>
    </Link>
  );
};

const RowCard = ({ e }: { e: NortheastEvent }) => {
  const photo = festivalPhoto(e);
  return (
    <Link to={festivalPath(e)} className="flex items-center gap-3.5 rounded-[1.125rem] border border-border bg-card p-2.5 active:bg-muted" data-testid="festival-row">
      <span className="relative h-[4.5rem] w-[4.5rem] shrink-0 overflow-hidden rounded-xl bg-muted">
        {photo ? (
          <img src={photo.src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        ) : (
          <CalendarDays className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-muted-foreground/60" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[0.95rem] font-semibold text-foreground">{e.name}</b>
        <small className="mt-0.5 block truncate text-[0.8125rem] text-muted-foreground">{placeLine(e)}</small>
        <span className="mt-1.5 block">
          <DatePill e={e} />
        </span>
      </span>
    </Link>
  );
};

const AppFestivals = ({ events, nextUp }: { events: NortheastEvent[]; nextUp: NortheastEvent | null }) => {
  const live = useMemo(() => events.filter((e) => eventLifecycle(e) === "live_now"), [events]);
  // The next-up festival has its own card above (Festivals F1), so the months skip it.
  const months = useMemo(
    () => groupByMonth(events.filter((e) => eventLifecycle(e) !== "live_now" && e.id !== nextUp?.id)),
    [events, nextUp],
  );
  // On now leads above Next up, so the month chips are months only.
  const tabs = useMemo(
    () => [
      ...months.map((m) => ({
        key: m.key,
        short: new Date(`${m.key}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }),
        events: m.events,
      })),
    ],
    [months],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const current = tabs.find((t) => t.key === picked) ?? tabs[0];

  return (
    <div className="pb-8 pt-[4.5rem]" data-testid="app-festivals">
      {/* One title per screen (R1.61b): the app bar says Festivals. */}
      <h1 className="sr-only">Festivals</h1>

      {live.length > 0 && (
        <section aria-labelledby="on-now-title" className="mt-4 space-y-2.5 px-5">
          <h2 id="on-now-title" className="sr-only">
            On now
          </h2>
          <LeadCard e={live[0]} />
          {live.slice(1).map((e) => (
            <RowCard key={e.id} e={e} />
          ))}
        </section>
      )}

      {nextUp && (
        <div className="mt-4 px-5">
          <NextUpFestival e={nextUp} variant="app" />
        </div>
      )}

      {tabs.length === 0 ? (
        !nextUp && live.length === 0 && <div className="px-5 pt-6">
          <EmptyState icon={CalendarDays} title="No festivals listed yet" description="We only list festivals once we can say when they are. More are on the way." />
        </div>
      ) : (
        <>
          <div role="tablist" aria-label="Month" className="mt-6 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
            {tabs.map((t) => {
              const on = t.key === current.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setPicked(t.key)}
                  className={cn(
                    "inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-[0.95rem] font-semibold",
                    on ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground active:bg-muted",
                  )}
                >
                  {t.short}
                </button>
              );
            })}
          </div>

          <div role="tabpanel" className="mt-4 space-y-5 px-5">
            <LeadCard e={current.events[0]} />
            {current.events.length > 1 && (
              <section aria-labelledby="later-title">
                <h2 id="later-title" className="mb-3 font-display text-[1.375rem] text-foreground">
                  Later this month
                </h2>
                <div className="space-y-2.5">
                  {current.events.slice(1).map((e) => (
                    <RowCard key={e.id} e={e} />
                  ))}
                </div>
              </section>
            )}
          </div>
        </>
      )}

      <p className="mt-8 px-5 text-sm text-muted-foreground">
        "Usual dates" means this year's dates aren't announced yet; check before you book. Want to know who celebrates what? Meet the{" "}
        <Link to="/cultures" className="font-semibold text-primary">
          tribes and cultures
        </Link>
        .
      </p>
    </div>
  );
};

export default AppFestivals;
