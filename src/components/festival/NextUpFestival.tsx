/**
 * "Next up" on /festivals (Festivals F1): the soonest festival as a card
 * with a countdown on its photo, the ride plan (leave → reach → festival)
 * from the route engine at the rider's pace, the state's permit with an
 * apply-by date, and the convoys riding there, with both actions on the
 * first screen. App: photo on top. Website: photo left, plan right.
 *
 * Nothing is guessed: the plan hides until the route engine has the km, the
 * permit tile says so when none is needed, and the convoy tile shows real
 * convoys and riders or offers to start one.
 */
import { Link } from "react-router-dom";
import { CalendarDays, Check, ChevronRight, MapPin, Shield, Users } from "lucide-react";
import PhotoCredit from "@/components/PhotoCredit";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GoingFaces } from "@/components/community/GoingFaces";
import { Ridge } from "@/components/stays/RoadStops";
import { useAuth } from "@/hooks/useAuth";
import { isRealFestivalId, useFestivalConvoys } from "@/hooks/useConvoys";
import { useFestivalKm } from "@/hooks/useFestivalKm";
import { splitEvents } from "@/lib/community/clubs";
import { festivalPath, festivalPhoto, planAroundHref } from "@/lib/events/calendar";
import { daysBetween } from "@/lib/events/lifecycle";
import { DEFAULT_PACE, daysUntil, permitRow, ridePlan, shortDate, type RidePlan } from "@/lib/events/ridePlan";
import { NE_STATES } from "@/lib/places";
import type { NortheastEvent } from "@/types/event";
import { cn } from "@/lib/utils";

type Variant = "app" | "web";

const stateLabel = (state: string) => NE_STATES.find((s) => s.value === state)?.label ?? state;

/** "Kisama Heritage Village, near Kohima · Nagaland", without the state twice. */
const placeLine = (e: Pick<NortheastEvent, "venue" | "state">) => {
  const state = stateLabel(e.state);
  return e.venue.includes(state) ? e.venue : `${e.venue} · ${state}`;
};

/** "30 Dec – 1 Jan", "7 Feb". */
const shortRange = (e: Pick<NortheastEvent, "start_date" | "end_date">) =>
  e.start_date === e.end_date ? shortDate(e.start_date) : `${shortDate(e.start_date)} – ${shortDate(e.end_date)}`;

const DateTrust = ({ status }: { status: string }) => {
  if (status === "confirmed")
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-safe">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        dates confirmed
      </span>
    );
  if (status === "fixed_annual") return <span>same dates every year</span>;
  return <span className="font-semibold text-primary">usual dates, not confirmed</span>;
};

/** "Kohima, Nagaland" → "Kohima": the timeline has room for the town only. */
const town = (place: string) => place.split(",")[0].trim();

const Node = ({ date, label, tone }: { date: string; label: string; tone: "leave" | "reach" | "fest" }) => (
  <span className="flex w-[4.75rem] shrink-0 flex-col items-center text-center">
    <span
      aria-hidden="true"
      className={cn(
        "mb-2 h-3.5 w-3.5 rounded-full",
        tone === "leave" && "bg-primary ring-4 ring-primary/25",
        tone === "reach" && "bg-foreground",
        tone === "fest" && "bg-safe",
      )}
    />
    <b className="text-[0.95rem] font-semibold tabular-nums text-foreground">{shortDate(date)}</b>
    <small className="mt-0.5 text-[0.75rem] leading-snug text-muted-foreground">{label}</small>
  </span>
);

const Leg = ({ top, bottom }: { top?: string; bottom?: string }) => (
  <span className="flex min-w-[2.5rem] flex-1 flex-col items-center pt-1.5">
    <span aria-hidden="true" className="w-full border-t-2 border-dashed border-primary/50" />
    {top && <small className="mt-1.5 whitespace-nowrap text-[0.75rem] leading-tight tabular-nums text-muted-foreground">{top}</small>}
    {bottom && <small className="whitespace-nowrap text-[0.75rem] leading-tight tabular-nums text-muted-foreground">{bottom}</small>}
  </span>
);

/** "1 night" between reaching and the festival; nothing when you reach on the day or after. */
const nightsBefore = (plan: RidePlan) => {
  const n = daysBetween(plan.reach, plan.start);
  return n > 0 ? `${n} ${n === 1 ? "night" : "nights"}` : undefined;
};

const Timeline = ({ e, plan }: { e: NortheastEvent; plan: RidePlan }) => (
  <div>
    <p className="mb-3 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
      Your ride · {DEFAULT_PACE.kmPerDay} km a day
    </p>
    <div
      className="flex items-start"
      role="img"
      aria-label={`Leave ${DEFAULT_PACE.from.name} on ${shortDate(plan.leave)}, ${plan.km} km over ${plan.days} ${plan.days === 1 ? "day" : "days"}, reach ${e.plan_destination} on ${shortDate(plan.reach)}, festival starts ${shortDate(plan.start)}.`}
    >
      <Node date={plan.leave} label={`Leave ${DEFAULT_PACE.from.name}`} tone="leave" />
      <Leg top={`${plan.km.toLocaleString("en-IN")} km`} bottom={`${plan.days} ${plan.days === 1 ? "day" : "days"}`} />
      <Node date={plan.reach} label={`Reach ${town(e.plan_destination)}`} tone="reach" />
      <Leg top={nightsBefore(plan)} />
      <Node date={plan.start} label="Festival" tone="fest" />
    </div>
    {plan.late && (
      <p className="mt-3 text-[0.8125rem] font-medium text-primary">
        Leave today and you'd reach on {shortDate(plan.reach)}, after it starts.
      </p>
    )}
  </div>
);

/** A fact with one next step. With `to`, the whole tile is the link (one big target, chevron in the corner). */
const Tile = ({ children, to, action }: { children: React.ReactNode; to?: string; action?: string }) => {
  const inner = (
    <>
      {children}
      {action && <span className="mt-auto block pt-2 text-[0.875rem] font-semibold text-primary">{action}</span>}
      {to && <ChevronRight className="absolute right-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />}
    </>
  );
  const cls = "relative flex min-h-[6.5rem] min-w-0 flex-col rounded-2xl border border-border p-3.5";
  return to ? (
    <Link to={to} className={cn(cls, "transition-colors hover:border-foreground/25 active:bg-muted")}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
};

const PermitTile = ({ e, plan }: { e: NortheastEvent; plan: RidePlan | null }) => {
  const permit = permitRow(e, plan?.leave ?? e.start_date);
  if (!permit)
    return (
      <Tile>
        <Shield className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <b className="mt-2 block text-[0.9rem] font-semibold text-foreground">No permit needed</b>
        <small className="mt-0.5 block text-[0.8125rem] text-muted-foreground">for Indian riders in {stateLabel(e.state)}</small>
      </Tile>
    );
  return (
    <Tile to={permit.href} action="Get it">
      <Shield className="h-4 w-4 text-foreground" aria-hidden="true" />
      <b className="mt-2 block text-[0.9rem] font-semibold text-foreground">{permit.name}</b>
      <small className="mt-0.5 block text-[0.8125rem] text-muted-foreground">
        {plan ? `Apply by ${shortDate(permit.applyBy)}` : "Apply before you leave"}
      </small>
    </Tile>
  );
};

/** The convoys riding there: real ones with faces, or an offer to start one. */
function useNextUpConvoys(e: NortheastEvent) {
  const { data = [], isLoading } = useFestivalConvoys(e.id);
  const { upcoming } = splitEvents(data);
  const rsvps = upcoming.flatMap((c) => c.rsvps ?? []);
  const riders = new Set(rsvps.filter((r) => r.status === "going").map((r) => r.user_id)).size;
  return { convoys: upcoming, rsvps, riders, isLoading: isRealFestivalId(e.id) && isLoading };
}

const ConvoyTile = ({ e, convoys }: { e: NortheastEvent; convoys: ReturnType<typeof useNextUpConvoys> }) => {
  const { user } = useAuth();
  if (convoys.isLoading)
    return (
      <Tile>
        <Skeleton className="h-full w-full flex-1 rounded-xl" />
      </Tile>
    );
  const n = convoys.convoys.length;
  if (n === 0)
    return (
      <Tile to={`${festivalPath(e)}?convoy=start#convoys`} action="Start one">
        <Users className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <b className="mt-2 block text-[0.9rem] font-semibold text-foreground">No convoy yet</b>
        <small className="mt-0.5 block text-[0.8125rem] text-muted-foreground">Ride in with others</small>
      </Tile>
    );
  return (
    <Tile to={`${festivalPath(e)}#convoys`} action="See them">
      <GoingFaces rsvps={convoys.rsvps} userId={user?.id} going={convoys.riders} className="[&>span:last-child]:sr-only" />
      <b className="mt-2 block text-[0.9rem] font-semibold text-foreground">
        {n} {n === 1 ? "convoy" : "convoys"} going
      </b>
      <small className="mt-0.5 block text-[0.8125rem] text-muted-foreground">
        {convoys.riders} {convoys.riders === 1 ? "rider" : "riders"}
      </small>
    </Tile>
  );
};

const Actions = ({ e, convoys }: { e: NortheastEvent; convoys: ReturnType<typeof useNextUpConvoys> }) => {
  const n = convoys.convoys.length;
  const primary = "h-12 flex-1 rounded-xl text-[0.95rem] font-semibold desk:h-11 desk:flex-none desk:px-6";
  const secondary = "h-12 flex-1 rounded-xl border-border bg-transparent text-[0.95rem] font-semibold desk:h-11 desk:flex-none desk:px-6";
  if (n > 0)
    return (
      <div className="flex gap-2.5">
        <Button asChild className={primary}>
          <Link to={n === 1 ? `/convoys/${convoys.convoys[0].id}` : `${festivalPath(e)}#convoys`}>
            <Users className="mr-2 h-4 w-4" aria-hidden="true" />
            {n === 1 ? "Join the convoy" : "Pick a convoy"}
          </Link>
        </Button>
        <Button asChild variant="outline" className={secondary}>
          <Link to={planAroundHref(e)}>Plan my own</Link>
        </Button>
      </div>
    );
  return (
    <div className="flex gap-2.5">
      <Button asChild className={primary}>
        <Link to={planAroundHref(e)}>Plan my ride</Link>
      </Button>
      <Button asChild variant="outline" className={secondary}>
        <Link to={festivalPath(e)}>Festival details</Link>
      </Button>
    </div>
  );
};

const Countdown = ({ days, variant }: { days: number; variant: Variant }) => (
  <span
    className={cn(
      "absolute left-3.5 top-3.5 flex min-w-[4.25rem] flex-col items-center rounded-2xl px-3 py-2",
      variant === "app" ? "bg-black/70 text-white" : "bg-card text-foreground shadow-sm",
    )}
  >
    {days === 1 ? (
      <b className="py-1 font-display text-[1.25rem] leading-none text-primary">Tomorrow</b>
    ) : (
      <>
        <b className="font-display text-[2rem] leading-none tabular-nums text-primary">{days}</b>
        <small className="mt-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em]">days</small>
      </>
    )}
  </span>
);

const NextUpFestival = ({ e, variant }: { e: NortheastEvent; variant: Variant }) => {
  const photo = festivalPhoto(e);
  const days = daysUntil(e);
  const km = useFestivalKm(e, DEFAULT_PACE.from);
  const plan = km.data ? ridePlan(e, km.data, DEFAULT_PACE) : null;
  const convoys = useNextUpConvoys(e);
  const showConvoys = isRealFestivalId(e.id);

  const body = (
    <div className={cn("flex flex-col", variant === "app" ? "gap-3.5 p-4" : "gap-5 p-7 lg:p-8")}>
      <div>
        <Link to={festivalPath(e)} className="block">
          <h2 className={cn("font-display leading-tight text-foreground", variant === "app" ? "text-[1.6rem]" : "text-[2.25rem]")}>{e.name}</h2>
        </Link>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[0.875rem] text-muted-foreground">
          <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">{shortRange(e)}</span>
          <span aria-hidden="true">·</span>
          <DateTrust status={e.date_status} />
        </p>
        <p className="mt-1 flex items-start gap-1.5 text-[0.875rem] leading-snug text-muted-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="line-clamp-2">{placeLine(e)}</span>
        </p>
      </div>

      {km.isLoading ? (
        <Skeleton className="h-[7.5rem] w-full rounded-2xl" aria-label="Working out the ride" />
      ) : plan ? (
        <div className="rounded-2xl bg-muted/60 p-4" data-testid="ride-plan">
          <Timeline e={e} plan={plan} />
        </div>
      ) : null}

      <div className={cn("grid gap-2.5", showConvoys ? "grid-cols-2" : "grid-cols-1")}>
        <PermitTile e={e} plan={plan} />
        {showConvoys && <ConvoyTile e={e} convoys={convoys} />}
      </div>

      <Actions e={e} convoys={convoys} />
    </div>
  );

  const photoBlock = (
    <div className={cn("relative overflow-hidden bg-muted", variant === "app" ? "h-44" : "min-h-[22rem]")}>
      {photo ? (
        <img src={photo.src} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <Ridge seed={e.name.length} />
      )}
      <Countdown days={days} variant={variant} />
      <span className="absolute right-3.5 top-3.5 rounded-full bg-black/70 px-3 py-1 text-[0.8125rem] font-semibold text-white">Next up</span>
      {photo?.credit && (
        <span className="absolute inset-x-3.5 bottom-2.5">
          <PhotoCredit photo={photo.credit} light card className="text-[0.6875rem] drop-shadow" />
        </span>
      )}
    </div>
  );

  return (
    <section
      aria-label={`Next up: ${e.name}, ${days === 1 ? "tomorrow" : `in ${days} days`}`}
      data-testid="next-up-festival"
      className={cn(
        "overflow-hidden border border-border bg-card",
        variant === "app" ? "rounded-3xl" : "grid rounded-[1.75rem] md:grid-cols-[1.15fr_1fr]",
      )}
    >
      {photoBlock}
      {body}
    </section>
  );
};

export default NextUpFestival;
