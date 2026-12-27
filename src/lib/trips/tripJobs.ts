/**
 * What's left to do before a trip (trip system T2a, v3 board 1): "Ready N of M",
 * the one job to do next, and the rest as a checklist.
 *
 * Only jobs the saved data can really answer: the plan itself, each permit the
 * route needs (permit_status), a stay for every night the planner left open,
 * the trip saved offline on this phone, and ride day. No guessed jobs, no
 * fake ticks. Pure, so the edge cases are unit-tested.
 */
import { isPlanned, localDay, tripStage } from "@/lib/trips/tripStage";
import { dayCards } from "@/lib/planner/tripScreen";
import type { DayPlan } from "@/types";
import type { PermitStatusValue } from "@/lib/permitReminder";
import { detectPermitStates } from "@/data/permits";

export type JobKind = "plan" | "permit" | "nights" | "offline" | "ride";

export interface TripJob {
  id: string;
  kind: JobKind;
  title: string;
  /** One plain line under the title. */
  sub: string;
  /** Why it matters, for the Next card. */
  why: string;
  /** Do it by this day (YYYY-MM-DD); null = now. */
  due: string | null;
  done: boolean;
  /** Permit jobs: the state. Nights jobs: the town of the first open night. */
  state?: string;
  town?: string;
  /** Nights: the planner split the route itself here ("Overnight near km 267"), so the rider picks the halt in Plan first. */
  pickHalt?: boolean;
}

/** The permit states on the route, from the stops and the trip's ends. */
export const tripPermitStates = (trip: {
  start_location?: string | null;
  end_location?: string | null;
  trip_data?: { waypoints?: { name?: string | null; address?: string | null }[] | null } | null;
}): string[] =>
  detectPermitStates([
    trip.start_location ?? "",
    trip.end_location ?? "",
    ...(trip.trip_data?.waypoints ?? []).map((w) => `${w.name ?? ""} ${w.address ?? ""}`),
  ]);

export interface JobTrip {
  status?: string | null;
  start_location?: string | null;
  end_location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  total_distance?: number | null;
  trip_data?: { dayPlans?: DayPlan[] | null } | null;
}

export interface JobPermit {
  state: string;
  /** "ILP", "PAP"… */
  label: string;
  /** The tracked row's status; null when not tracked yet. */
  status: PermitStatusValue | null;
}

/** "Inner Line Permit (Tourist eILP)" → "ILP"; "Protected-area permit…" → "PAP". */
export const permitShort = (permitType: string | undefined) =>
  !permitType ? "Permit" : /inner line/i.test(permitType) ? "ILP" : /protected/i.test(permitType) ? "PAP" : "Permit";

export interface JobInput {
  permits: JobPermit[];
  /** A pack for this trip is saved on this phone. */
  savedOffline: boolean;
}

/** Days before leaving that each job is due (the F1 rule for permits). */
export const LEAD_DAYS = { permit: 4, nights: 14, offline: 2 } as const;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const day = (s: string | null | undefined) => (s ? s.slice(0, 10) : null);
const asDate = (d: string) => new Date(`${d}T00:00:00Z`);

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export const daysBetween = (from: string, to: string) => Math.round((asDate(to).getTime() - asDate(from).getTime()) / 86_400_000);

export const addDays = (d: string, n: number) => {
  const x = asDate(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

/** "21 Jan" */
export const shortDay = (d: string) => {
  const x = asDate(d);
  return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}`;
};

/** "Thu 4 Feb" */
export const weekDay = (d: string) => `${WEEKDAYS[asDate(d).getUTCDay()]} ${shortDay(d)}`;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The name Plan gives a night it split itself (routeDayPlans). */
const SPLIT = /^Overnight near km (\d+)$/i;

/** The town a day ends in, from its leg title ("Dirang → Tawang" → "Tawang"). */
const endTown = (title: string) => {
  const parts = title.split("→");
  return parts.length > 1 ? parts[parts.length - 1].trim() : null;
};

function planJob(trip: JobTrip): TripJob {
  const done = isPlanned(trip);
  const missing = !trip.start_location?.trim()
    ? "Add where you start"
    : !trip.end_location?.trim()
      ? "Add where you're going"
      : !((trip.total_distance ?? 0) > 0)
        ? "Work out the route"
        : "Add a start date";
  return {
    id: "plan",
    kind: "plan",
    title: done ? "Route and dates" : missing,
    sub: done ? "Set in Plan" : "In Plan",
    why: "Everything else on this list counts back from the day you leave.",
    due: null,
    done,
  };
}

/**
 * The jobs for this trip, in the order they're due (now first, ride day last).
 * A trip still being planned has only the plan job: nothing else can be dated yet.
 */
export function tripJobs(trip: JobTrip, input: JobInput, now = new Date()): TripJob[] {
  const plan = planJob(trip);
  const leave = day(trip.start_date);
  if (!plan.done || !leave) return [plan];

  const stage = tripStage(trip, now);
  const jobs: TripJob[] = [plan];

  for (const p of input.permits) {
    const done = p.status === "received";
    jobs.push({
      id: `permit-${p.state}`,
      kind: "permit",
      title: `${p.state.replace(/ Pradesh$/, "")} ${p.label}`,
      sub: done ? "You have it" : p.status === "applied" ? "Applied, waiting" : p.status === "expired" ? "Expired, apply again" : "Not applied yet",
      why: `Checked at the state gate on ${weekDay(leave)}. Keep the PDF on your phone.`,
      due: addDays(leave, -LEAD_DAYS.permit),
      done,
      state: p.state,
    });
  }

  const cards = dayCards(trip.trip_data?.dayPlans, leave);
  // The last day's empty slot isn't a night out: you ride home (same rule as the Days tab).
  const isOpen = (i: number) => cards[i].stayOpen && i < cards.length - 1;
  const nights = cards.filter((c, i) => c.stay || isOpen(i));
  if (nights.length > 0) {
    const open = cards.filter((_, i) => isOpen(i));
    const first = open[0];
    const end = first ? endTown(first.title) : null;
    // Plan's own split when no halt was picked: a place on the road, not a town to search.
    const split = end ? SPLIT.exec(end) : null;
    const town = split ? null : end;
    const left = `${open.length} of ${plural(nights.length, "night")} still open`;
    jobs.push({
      id: "nights",
      kind: "nights",
      title:
        open.length === 0
          ? "A bed for every night"
          : split
            ? `Pick where you stop on night ${first!.n}`
            : town
              ? `Find a night in ${town}`
              : plural(open.length, "night") + " without a bed",
      sub: open.length === 0 ? `${plural(nights.length, "night")}, all picked` : split ? `Around km ${split[1]} · no town picked yet` : left,
      why: split
        ? "Plan split the day for you. Pick a town to stop in, then find a bed there."
        : "Hosts in the hills answer best about two weeks ahead.",
      due: addDays(leave, -LEAD_DAYS.nights),
      done: open.length === 0,
      town: town ?? undefined,
      ...(split ? { pickHalt: true } : {}),
    });
  }

  jobs.push({
    id: "offline",
    kind: "offline",
    title: "Save offline",
    sub: input.savedOffline ? "On this phone" : "For the no-signal stretches",
    why: "The route, day plan and contacts open with no signal.",
    due: addDays(leave, -LEAD_DAYS.offline),
    done: input.savedOffline,
  });

  jobs.push({
    id: "ride",
    kind: "ride",
    title: "Ride day",
    sub: "Start the ride so home can follow",
    why: "Your live link goes to the people you pick.",
    due: leave,
    // Never ticked ahead of time: only once the trip is on the road or over.
    done: stage === "riding" || stage === "past" || stage === "done",
  });

  return jobs;
}

const RANK: Record<JobKind, number> = { plan: 0, permit: 1, nights: 2, offline: 3, ride: 4 };

/**
 * The one job to do next: the earliest-due one not done. A job past its lead time
 * counts as due today, so when several are, the one that matters most leads
 * (no permit, no entry; a bed can be found late).
 */
export function nextJob(jobs: TripJob[], now = new Date(), later: Later = {}): TripJob | null {
  const today = localDay(now);
  const when = (j: TripJob) => (!j.due || j.due < today ? today : j.due);
  const open = jobs.filter((j) => !j.done);
  if (open.length === 0) return null;
  // A job put off with Later steps aside until its day comes; if every open job is put off, the plain order stands.
  const awake = open.filter((j) => !isLater(j, later, now));
  return [...(awake.length ? awake : open)].sort((a, b) => when(a).localeCompare(when(b)) || RANK[a.kind] - RANK[b.kind])[0];
}

/** Jobs the rider put off with Later: job id → the day it comes back (YYYY-MM-DD). */
export type Later = Record<string, string>;

/** Put off and its day hasn't come yet. Still not done: Ready N of M doesn't change. */
export const isLater = (j: TripJob, later: Later, now = new Date()) => !j.done && !!later[j.id] && later[j.id] > localDay(now);

/**
 * When a permit put off with Later comes back, or null when Later isn't offered.
 * Never past its own due day: before that it waits for the due day; once the due
 * day is here it waits one day at most; from the day before leaving, no Later.
 */
export function laterUntil(j: TripJob, leave: string | null | undefined, now = new Date()): string | null {
  const start = day(leave);
  if (j.kind !== "permit" || j.done || !start) return null;
  const today = localDay(now);
  const lastDay = addDays(start, -1);
  if (today >= lastDay) return null;
  const back = j.due && j.due > today ? j.due : addDays(today, 1);
  return back > lastDay ? lastDay : back;
}

/** The due date has passed (the lead time is gone, so: do it now). */
export const isOverdue = (due: string | null, now = new Date()) => !!due && due < localDay(now);

/** "31 days left", "Due today", "Do it now" once the lead time has gone; null for now-jobs. */
export function dueText(due: string | null, now = new Date()): string | null {
  if (!due) return null;
  const d = daysBetween(localDay(now), due);
  if (d === 0) return "Due today";
  if (d < 0) return "Do it now";
  return `${plural(d, "day")} left`;
}

/** The line under the title: "45 days to go · leave Thu 4 Feb". */
export function countdownLine(trip: JobTrip, now = new Date()): string | null {
  const stage = tripStage(trip, now);
  const leave = day(trip.start_date);
  if (stage === "riding") return "On the road today";
  if (stage === "past" || stage === "done") return null;
  if (!leave) return stage === "draft" ? "Draft · add a start date" : null;
  const d = daysBetween(localDay(now), leave);
  if (d === 1) return `Leave tomorrow · ${weekDay(leave)}`;
  return `${plural(d, "day")} to go · leave ${weekDay(leave)}`;
}

/** Short names of the jobs still open, for "Nights · ILP · Offline to go". */
export function leftToGo(jobs: TripJob[]): string | null {
  const open = jobs.filter((j) => !j.done && j.kind !== "ride");
  if (open.length === 0) return jobs.every((j) => j.done) ? "All done" : "Only the ride left";
  const name = (j: TripJob) =>
    j.kind === "permit" ? (j.title.split(" ").pop() ?? "Permit") : j.kind === "nights" ? "Nights" : j.kind === "offline" ? "Offline" : "Plan";
  return `${[...new Set(open.map(name))].join(" · ")} to go`;
}
