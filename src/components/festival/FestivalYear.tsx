/**
 * The festival year (Festivals F2): month chips pinned under the top bar,
 * each with its count and the season marks (❄ snow on high passes, ☂ monsoon
 * landslides) and the key for them; then every month's festivals as cards.
 * A card says when to leave at the rider's pace, the one thing to know before
 * going (+N for the rest), and has a bell for one reminder two weeks before.
 * App: one column. Website: three.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, BellRing, ChevronRight, MapPin } from "lucide-react";
import { toast } from "sonner";
import PhotoCredit from "@/components/PhotoCredit";
import { Ridge } from "@/components/stays/RoadStops";
import { useFestivalKm } from "@/hooks/useFestivalKm";
import { useFestivalReminders } from "@/hooks/useFestivalReminders";
import { festivalPath, festivalPhoto, planAroundHref, type FestivalMonth } from "@/lib/events/calendar";
import { daysBetween, todayIST } from "@/lib/events/lifecycle";
import { DEFAULT_PACE, daysUntil, ridePlan, shortDate } from "@/lib/events/ridePlan";
import { SEASON_KEY, beforeYouGo, monthSeasons, type Season } from "@/lib/events/year";
import { NE_STATES } from "@/lib/places";
import type { NortheastEvent } from "@/types/event";
import { cn } from "@/lib/utils";

type Variant = "app" | "web";

const stateLabel = (state: string) => NE_STATES.find((s) => s.value === state)?.label ?? state;
const placeLine = (e: Pick<NortheastEvent, "venue" | "state">) => {
  const state = stateLabel(e.state);
  return e.venue.includes(state) ? e.venue : `${e.venue} · ${state}`;
};
const monthShort = (key: string) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Days ahead the reminder goes out. */
const REMIND_DAYS = 14;

const BellButton = ({ e }: { e: NortheastEvent }) => {
  const { ids, toggle, signedIn } = useFestivalReminders();
  const navigate = useNavigate();
  const location = useLocation();
  const on = ids.has(e.id);
  const onClick = () => {
    if (!signedIn) return navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);
    toggle.mutate(
      { eventId: e.id, on: !on },
      {
        onSuccess: () => {
          if (on) return toast("Reminder off", { description: e.name });
          const when = addDays(e.start_date, -REMIND_DAYS);
          const today = todayIST();
          toast.success("We'll remind you", {
            description: when > today ? `On ${shortDate(when)}, two weeks before ${e.name}.` : `Tomorrow morning, before ${e.name}.`,
          });
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={on ? `Reminder set for ${e.name}` : `Remind me about ${e.name}`}
      className={cn(
        "absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full transition-colors desk:h-10 desk:w-10",
        on ? "bg-primary text-primary-foreground" : "bg-black/60 text-white hover:bg-black/75",
      )}
    >
      {on ? <BellRing className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" /> : <Bell className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />}
    </button>
  );
};

const BeforeYouGoLine = ({ e }: { e: NortheastEvent }) => {
  const items = beforeYouGo(e);
  if (items.length === 0) return null;
  const [first, ...rest] = items;
  return (
    <p className="mt-3 flex items-center gap-2" data-testid="before-you-go">
      <span
        className={cn(
          "inline-flex min-w-0 items-center rounded-lg px-2.5 py-1.5 text-[0.8125rem] font-medium",
          first.tone === "warn" ? "bg-primary/10 text-primary" : "bg-muted text-foreground",
        )}
      >
        <span className="truncate">{first.text}</span>
      </span>
      {rest.length > 0 && (
        <span className="shrink-0 text-[0.8125rem] font-semibold text-muted-foreground" title={rest.map((r) => r.text).join(" · ")}>
          +{rest.length}
          <span className="sr-only">: {rest.map((r) => r.text).join(", ")}</span>
        </span>
      )}
    </p>
  );
};

const LeaveBy = ({ e }: { e: NortheastEvent }) => {
  const km = useFestivalKm(e, DEFAULT_PACE.from);
  const plan = km.data ? ridePlan(e, km.data, DEFAULT_PACE) : null;
  if (!plan) {
    return (
      <span className="min-w-0 text-[0.875rem] text-muted-foreground">
        {shortDate(e.start_date)}
        {e.end_date !== e.start_date && ` – ${shortDate(e.end_date)}`}
      </span>
    );
  }
  const today = todayIST();
  const leaveSoon = daysBetween(today, plan.leave) <= 7;
  return (
    <span className="min-w-0">
      <b className={cn("block text-[0.95rem] font-semibold tabular-nums", leaveSoon ? "text-primary" : "text-foreground")}>
        {plan.leave === today ? "Leave today" : `Leave by ${shortDate(plan.leave)}`}
      </b>
      <small className="block truncate text-[0.8125rem] tabular-nums text-muted-foreground">
        {plan.km.toLocaleString("en-IN")} km · {plan.days} {plan.days === 1 ? "day" : "days"} from {DEFAULT_PACE.from.name}
      </small>
    </span>
  );
};

export const YearCard = ({ e, variant }: { e: NortheastEvent; variant: Variant }) => {
  const photo = festivalPhoto(e);
  const start = new Date(`${e.start_date}T00:00:00Z`);
  return (
    <article
      className={cn("relative flex flex-col overflow-hidden border border-border bg-card", variant === "app" ? "rounded-3xl" : "rounded-[1.5rem]")}
      data-testid="year-card"
    >
      <div className={cn("relative overflow-hidden bg-muted", variant === "app" ? "h-44" : "h-48")}>
        {photo ? (
          <img src={photo.src} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <Ridge seed={e.name.length} />
        )}
        <span
          aria-hidden="true"
          className={cn(
            "absolute left-3 top-3 flex min-w-[3.25rem] flex-col items-center rounded-xl px-2 py-1.5 leading-none tabular-nums",
            variant === "app" ? "bg-black/70 text-white" : "bg-card text-foreground shadow-sm",
          )}
        >
          <span className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-primary">
            {start.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}
          </span>
          <span className="mt-0.5 font-display text-[1.6rem] leading-none">{start.getUTCDate()}</span>
        </span>
        {daysUntil(e) > 1 && <BellButton e={e} />}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className={cn("font-display leading-snug text-foreground", variant === "app" ? "text-[1.35rem]" : "text-[1.4rem]")}>
          {/* The whole card opens the festival; the bell and Plan sit above it. */}
          <Link to={festivalPath(e)} className="after:absolute after:inset-0 focus-visible:outline-none">
            {e.name}
          </Link>
        </h3>
        {e.summary && <p className="mt-1 line-clamp-1 text-[0.875rem] text-muted-foreground">{e.summary}</p>}
        <p className="mt-1.5 flex items-start gap-1.5 text-[0.8125rem] leading-snug text-muted-foreground">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="line-clamp-1">{placeLine(e)}</span>
        </p>
        <BeforeYouGoLine e={e} />

        <div className="flex-1" />
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
          <LeaveBy e={e} />
          <Link
            to={planAroundHref(e)}
            className="relative z-10 inline-flex h-11 shrink-0 items-center rounded-xl border border-border pl-4 pr-3 text-[0.875rem] font-semibold text-foreground hover:border-foreground/30 active:bg-muted desk:h-10"
          >
            Plan<span className="sr-only"> a trip to {e.name}</span>
            <ChevronRight className="-mr-1 ml-0.5 h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {photo?.credit && <PhotoCredit photo={photo.credit} card className="relative z-10 mt-2 text-[0.6875rem]" />}
      </div>
    </article>
  );
};

const SeasonMark = ({ s }: { s: Season }) => (
  <span aria-hidden="true" className="text-[0.8em] text-muted-foreground">
    {SEASON_KEY[s].mark}
  </span>
);

/** Which month section is under the pinned chips. */
function useActiveMonth(keys: string[]) {
  const [active, setActive] = useState(keys[0]);
  useEffect(() => {
    setActive((a) => (keys.includes(a) ? a : keys[0]));
    const sections = keys.map((k) => document.getElementById(`month-${k}`)).filter((el): el is HTMLElement => !!el);
    if (sections.length === 0 || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id.replace("month-", ""));
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [keys]);
  return [active, setActive] as const;
}

const FestivalYear = ({ months, variant }: { months: FestivalMonth[]; variant: Variant }) => {
  const keyString = months.map((m) => m.key).join(",");
  // A new array only when the months change, so the observer isn't rebuilt every render.
  const keys = useMemo(() => (keyString ? keyString.split(",") : []), [keyString]);
  const [active, setActive] = useActiveMonth(keys);
  const chipsRef = useRef<HTMLDivElement>(null);

  // Keep the active chip in view as the year scrolls.
  useEffect(() => {
    chipsRef.current?.querySelector<HTMLElement>(`[data-month="${active}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  if (months.length === 0) return null;
  const seasons = monthSeasons(months.flatMap((m) => m.events));

  const jump = (key: string) => {
    setActive(key);
    document.getElementById(`month-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div data-testid="festival-year">
      <div
        className={cn(
          "sticky z-20 border-b border-border bg-background",
          variant === "app" ? "top-14 -mx-0 px-5 pb-2 pt-2" : "top-16 -mx-4 px-4 pb-2.5 pt-3 sm:-mx-6 sm:px-6 lg:top-[4.5rem]",
        )}
      >
        <div ref={chipsRef} role="tablist" aria-label="Month" className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {months.map((m) => {
            const on = m.key === active;
            const marks = monthSeasons(m.events);
            return (
              <button
                key={m.key}
                type="button"
                role="tab"
                aria-selected={on}
                data-month={m.key}
                onClick={() => jump(m.key)}
                aria-label={`${m.label}, ${m.events.length} ${m.events.length === 1 ? "festival" : "festivals"}${marks.map((s) => `, ${SEASON_KEY[s].label.toLowerCase()}`).join("")}`}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[0.9rem] font-semibold desk:h-9 desk:px-3.5",
                  on ? "border-foreground bg-foreground text-background [&_span]:text-background/70" : "border-border bg-card text-foreground hover:border-foreground/30 active:bg-muted",
                )}
              >
                {monthShort(m.key)}
                <span className="text-[0.8em] font-medium tabular-nums text-muted-foreground">{m.events.length}</span>
                {marks.map((s) => (
                  <SeasonMark key={s} s={s} />
                ))}
              </button>
            );
          })}
        </div>
        {seasons.length > 0 && (
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[0.75rem] text-muted-foreground" data-testid="season-key">
            {seasons.map((s) => (
              <span key={s}>
                <span aria-hidden="true">{SEASON_KEY[s].mark}</span> {SEASON_KEY[s].label}
              </span>
            ))}
          </p>
        )}
      </div>

      <div className={cn(variant === "app" ? "mt-4 space-y-8 px-5" : "mt-6 space-y-12")}>
        {months.map((m) => (
          <section key={m.key} id={`month-${m.key}`} aria-labelledby={`month-${m.key}-title`} className={variant === "app" ? "scroll-mt-32" : "scroll-mt-40"}>
            <h2 id={`month-${m.key}-title`} className={cn("mb-3 font-display text-foreground", variant === "app" ? "text-[1.375rem]" : "text-2xl")}>
              {m.label}
            </h2>
            <div className={cn("grid gap-4", variant === "web" && "sm:grid-cols-2 lg:grid-cols-3")}>
              {m.events.map((e) => (
                <YearCard key={e.id} e={e} variant={variant} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

export default FestivalYear;
