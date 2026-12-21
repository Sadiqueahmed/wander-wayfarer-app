/**
 * /festivals (P3.4): the festival calendar. Live and upcoming editions from
 * northeast_events, grouped by month, filterable by state. Every festival
 * says how sure its dates are and links to "Plan a trip around this".
 */
import { isNative, publicOrigin } from "@/lib/native/platform";
import AppFestivals from "@/components/app/AppFestivals";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarCheck, CalendarClock, CalendarDays, CalendarRange, PartyPopper } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, FilterBar, PageHeader, type FilterOption } from "@/components/design";
import { FestivalRow } from "@/components/home/Festivals";
import { NermSlot } from "@/components/nerm/NermBanner";
import NextUpFestival from "@/components/festival/NextUpFestival";
import { useNortheastEvents } from "@/hooks/useNortheastEvents";
import { activeEvents, eventLifecycle } from "@/lib/events/lifecycle";
import { DATE_STATUS_LABEL, groupByMonth } from "@/lib/events/calendar";
import { NE_STATES } from "@/lib/places";
import { nextUpFestival } from "@/lib/events/ridePlan";

const ALL = "all";

const DATE_KEY = [
  { status: "confirmed", icon: CalendarCheck, note: "announced by the organisers; we link the source." },
  { status: "fixed_annual", icon: CalendarRange, note: "a traditional festival on fixed calendar dates." },
  { status: "expected", icon: CalendarClock, note: "when it's usually held; check before you book." },
] as const;

const Festivals = () => {
  const [params, setParams] = useSearchParams();
  const events = useNortheastEvents();
  const active = useMemo(() => activeEvents(events), [events]);

  const stateParam = params.get("state");
  const state = NE_STATES.some((s) => s.value === stateParam) ? stateParam! : ALL;
  const setState = (v: string) => {
    const next = new URLSearchParams(params);
    if (v === ALL) next.delete("state");
    else next.set("state", v);
    setParams(next, { replace: true });
  };

  const options: FilterOption[] = [
    { value: ALL, label: "All states", count: active.length },
    ...NE_STATES.map((s) => ({ value: s.value, label: s.label, count: active.filter((e) => e.state === s.value).length })),
  ];

  const shown = state === ALL ? active : active.filter((e) => e.state === state);
  const live = shown.filter((e) => eventLifecycle(e) === "live_now");
  // Festivals F1: the soonest one leads with its ride plan, and isn't repeated in its month.
  const nextUp = nextUpFestival(shown);
  const months = groupByMonth(shown.filter((e) => eventLifecycle(e) !== "live_now" && e.id !== nextUp?.id));
  const stateLabel = NE_STATES.find((s) => s.value === state)?.label;

  // The app's calendar (P11.8 B4c, 09-festivals): month chips, a lead photo card, rows.
  if (isNative()) {
    return (
      <div className="min-h-screen bg-background">
        <SEO title="Festival calendar — Northeast India" description="Upcoming festivals across the eight Northeast states." canonical={`${publicOrigin()}/festivals`} />
        <Header />
        <AppFestivals events={shown} nextUp={nextUp} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Festival calendar — Northeast India"
        description="Hornbill, Sangai, Bihu, Nyokum and more: upcoming festivals across the eight Northeast states, with honest dates and a trip planner for each."
        canonical={`${publicOrigin()}/festivals`}
      />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          eyebrow="Explore"
          back={{ to: "/explore", label: "All places" }}
          title="Festival calendar"
          description="Plan the ride around a festival. Dates come from the organisers where they've announced them, and we say so when they haven't."
        >
          <FilterBar label="Filter by state" options={options} value={state} onChange={setState} hideEmpty />
        </PageHeader>

        <div className="mx-auto w-full max-w-6xl space-y-10 px-4 pb-16 sm:px-6">
          {live.length > 0 && (
            <section aria-labelledby="month-live" className="scroll-mt-24">
              <h2 id="month-live" className="mb-4 flex items-center gap-2 font-display text-2xl text-foreground">
                <PartyPopper className="h-5 w-5 text-primary" aria-hidden="true" />
                Happening now
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {live.map((e) => (
                  <FestivalRow key={e.id} festival={e} />
                ))}
              </div>
            </section>
          )}

          {nextUp && <NextUpFestival e={nextUp} variant="web" />}
          <NermSlot compact />
          {months.length > 1 && (
            <nav aria-label="Jump to month" className="scroll-x no-scrollbar -mx-4 flex gap-2 px-4 pr-8 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] sm:mx-0 sm:flex-wrap sm:px-0 sm:[mask-image:none]">
              {months.map((m) => (
                <a
                  key={m.key}
                  href={`#month-${m.key}`}
                  className="inline-flex h-10 shrink-0 desk:h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground hover:border-foreground/30"
                >
                  {m.label}
                  <span className="tabular-nums text-muted-foreground">{m.events.length}</span>
                </a>
              ))}
            </nav>
          )}

          {shown.length === 0 && (
            <EmptyState
              icon={CalendarDays}
              title={stateLabel ? `No festivals listed in ${stateLabel} yet` : "No festivals listed yet"}
              description="We only list festivals once we can say when they are. More are on the way."
              action={stateLabel ? { label: "See all states", onClick: () => setState(ALL) } : undefined}
            />
          )}

          {months.map((m) => (
            <section key={m.key} id={`month-${m.key}`} aria-labelledby={`month-${m.key}-title`} className="scroll-mt-24">
              <h2 id={`month-${m.key}-title`} className="mb-4 font-display text-2xl text-foreground">
                {m.label}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {m.events.map((e) => (
                  <FestivalRow key={e.id} festival={e} />
                ))}
              </div>
            </section>
          ))}

          <aside aria-labelledby="dates-key-title" className="rounded-2xl border border-border bg-muted/50 p-5">
            <h2 id="dates-key-title" className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              How sure are the dates?
            </h2>
            <ul className="grid gap-3 text-sm sm:grid-cols-3">
              {DATE_KEY.map(({ status, icon: Icon, note }) => (
                <li key={status} className="flex gap-2.5">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="text-muted-foreground">
                    <span className="font-medium text-foreground">{DATE_STATUS_LABEL[status]}:</span> {note}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted-foreground">
              Want to know who celebrates what? Meet the{" "}
              <Link to="/cultures" className="font-medium text-primary hover:underline">
                tribes and cultures
              </Link>
              .
            </p>
          </aside>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Festivals;
