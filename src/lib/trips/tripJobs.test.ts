import { describe, expect, it } from "vitest";
import { countdownLine, dueText, isLater, laterUntil, leftToGo, nextJob, tripJobs, type JobTrip } from "./tripJobs";
import type { DayPlan } from "@/types";

const NOW = new Date(2026, 11, 21, 10, 0); // Mon 21 Dec 2026, local

const day = (i: number, leg: string, stay: string | null): DayPlan =>
  ({
    id: `d${i}`,
    items: [
      { id: `leg${i}`, type: "leg", title: leg },
      ...(stay === null ? [] : [{ id: `l${i}`, type: "lodging", title: stay }]),
    ],
  }) as unknown as DayPlan;

const planned: JobTrip = {
  status: "planned",
  start_location: "Guwahati, Assam",
  end_location: "Tawang, Arunachal Pradesh",
  start_date: "2027-02-04",
  end_date: "2027-02-11",
  total_distance: 1024,
  trip_data: {
    dayPlans: [day(0, "Guwahati → Dirang", "Zewa Cottage"), day(1, "Dirang → Tawang", "Find accommodation"), day(2, "Tawang → Guwahati", null)],
  },
};

const ilp = { state: "Arunachal Pradesh", label: "ILP", status: null };

describe("tripJobs", () => {
  it("a night halt put on a homestay in Plan counts as that night's bed", () => {
    const trip: JobTrip = {
      ...planned,
      trip_data: {
        dayPlans: [day(0, "Guwahati to Namfang - Sangti Riverside Homestay", "Find accommodation"), day(1, "Namfang - Sangti Riverside Homestay to Dirang", "Find accommodation")],
      },
    };
    const nights = tripJobs(trip, { permits: [], savedOffline: false }, NOW).find((j) => j.kind === "nights");
    expect(nights).toMatchObject({ done: true, title: "A bed for every night" });
  });

  it("a draft has only the plan job, saying what's missing", () => {
    const jobs = tripJobs({ start_location: "Guwahati", end_location: "Tawang", total_distance: 300 }, { permits: [ilp], savedOffline: false }, NOW);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ kind: "plan", done: false, title: "Add a start date" });
    expect(tripJobs({ start_location: "Guwahati" }, { permits: [], savedOffline: false }, NOW)[0].title).toBe("Add where you're going");
  });

  it("a planned trip: plan, each permit, nights, offline, ride day, dated back from leaving", () => {
    const jobs = tripJobs(planned, { permits: [ilp], savedOffline: false }, NOW);
    expect(jobs.map((j) => j.kind)).toEqual(["plan", "permit", "nights", "offline", "ride"]);
    expect(jobs.find((j) => j.kind === "permit")).toMatchObject({ title: "Arunachal ILP", due: "2027-01-31", done: false, sub: "Not applied yet" });
    expect(jobs.find((j) => j.kind === "nights")).toMatchObject({ title: "Find a night in Tawang", due: "2027-01-21", done: false, sub: "1 of 2 nights still open", town: "Tawang" });
    expect(jobs.find((j) => j.kind === "offline")).toMatchObject({ due: "2027-02-02", done: false });
    expect(jobs.find((j) => j.kind === "ride")).toMatchObject({ due: "2027-02-04", done: false });
  });

  it("no permit job when no state needs one; no nights job when the planner left no stay slots", () => {
    const noNights = { ...planned, trip_data: { dayPlans: [day(0, "Guwahati → Shillong", null)] } };
    const jobs = tripJobs(noNights, { permits: [], savedOffline: true }, NOW);
    expect(jobs.map((j) => j.kind)).toEqual(["plan", "offline", "ride"]);
  });

  it("ticks what's done; ride day is never ticked ahead of time", () => {
    const allNights = { ...planned, trip_data: { dayPlans: [day(0, "Guwahati → Dirang", "Zewa Cottage")] } };
    const jobs = tripJobs(allNights, { permits: [{ ...ilp, status: "received" }], savedOffline: true }, NOW);
    expect(jobs.filter((j) => j.done).map((j) => j.kind)).toEqual(["plan", "permit", "nights", "offline"]);
    expect(leftToGo(jobs)).toBe("Only the ride left");
    const riding = tripJobs(allNights, { permits: [], savedOffline: true }, new Date(2027, 1, 5, 9));
    expect(riding.find((j) => j.kind === "ride")?.done).toBe(true);
    expect(leftToGo(riding)).toBe("All done");
  });
});

describe("nextJob", () => {
  it("the earliest-due open job; the plan job beats any date", () => {
    const jobs = tripJobs(planned, { permits: [ilp], savedOffline: false }, NOW);
    expect(nextJob(jobs)?.kind).toBe("nights"); // 21 Jan, before the ILP's 31 Jan
    const draft = tripJobs({ start_location: "Guwahati" }, { permits: [], savedOffline: false }, NOW);
    expect(nextJob(draft)?.kind).toBe("plan");
    expect(nextJob([])).toBeNull();
  });
});

describe("words", () => {
  it("dueText: left, today, late", () => {
    expect(dueText("2027-01-21", NOW)).toBe("31 days left");
    expect(dueText("2026-12-21", NOW)).toBe("Due today");
    expect(dueText("2026-12-17", NOW)).toBe("Do it now");
    expect(dueText(null, NOW)).toBeNull();
  });

  it("countdownLine by stage", () => {
    expect(countdownLine(planned, NOW)).toBe("45 days to go · leave Thu 4 Feb");
    expect(countdownLine(planned, new Date(2027, 1, 3, 20))).toBe("Leave tomorrow · Thu 4 Feb");
    expect(countdownLine(planned, new Date(2027, 1, 6, 8))).toBe("On the road today");
    expect(countdownLine(planned, new Date(2027, 2, 1))).toBeNull();
    expect(countdownLine({ start_location: "Guwahati" }, NOW)).toBe("Draft · add a start date");
  });

  it("leftToGo names open jobs once each", () => {
    const jobs = tripJobs(planned, { permits: [ilp, { state: "Nagaland", label: "ILP", status: "applied" }], savedOffline: false }, NOW);
    expect(leftToGo(jobs)).toBe("ILP · Nights · Offline to go");
  });
});

describe("close to leaving (owner's Dong trip, 2026-12-27)", () => {
  const soon: JobTrip = {
    ...planned,
    start_date: "2026-12-24",
    end_date: "2026-12-26",
    trip_data: { dayPlans: [day(0, "Guwahati → Overnight near km 267", "Find accommodation"), day(1, "Overnight near km 267 → Dong", null)] },
  };

  it("Plan's own split is a place to pick, not a town to search", () => {
    const nights = tripJobs(soon, { permits: [ilp], savedOffline: false }, NOW).find((j) => j.kind === "nights")!;
    expect(nights).toMatchObject({ title: "Pick where you stop on night 1", sub: "Around km 267 · no town picked yet", pickHalt: true });
    expect(nights.town).toBeUndefined();
  });

  it("both overdue: the permit leads, and it says do it now, not late", () => {
    const jobs = tripJobs(soon, { permits: [ilp], savedOffline: false }, NOW);
    expect(nextJob(jobs, NOW)?.kind).toBe("permit");
    expect(dueText(nextJob(jobs, NOW)!.due, NOW)).toBe("Do it now");
  });
});

describe("Later on the ILP", () => {
  // Leave Thu 4 Feb: the ILP is due 31 Jan, the open night 21 Jan.
  const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10, 0);
  const jobs = (now: Date) => tripJobs(planned, { permits: [ilp], savedOffline: false }, now);
  const permit = (now: Date) => jobs(now).find((j) => j.kind === "permit")!;

  it("before its due day, Later waits for the due day; Next moves on; Ready doesn't change", () => {
    const now = at(2027, 1, 25); // night's due day passed, so the ILP and the night are both "now"
    expect(nextJob(jobs(now), now)?.kind).toBe("nights");
    const early = at(2027, 1, 10);
    expect(laterUntil(permit(early), planned.start_date, early)).toBe("2027-01-31");
  });

  it("once due, Later is one day at most; the ILP is Next again when its day comes", () => {
    const now = at(2027, 2, 1); // ILP overdue (31 Jan)
    expect(nextJob(jobs(now), now)?.kind).toBe("permit");
    const until = laterUntil(permit(now), planned.start_date, now)!;
    expect(until).toBe("2027-02-02");
    const later = { [permit(now).id]: until };
    expect(isLater(permit(now), later, now)).toBe(true);
    expect(nextJob(jobs(now), now, later)?.kind).toBe("nights");
    expect(jobs(now).filter((j) => j.done)).toHaveLength(1); // still only the plan
    const back = at(2027, 2, 2);
    expect(nextJob(jobs(back), back, later)?.kind).toBe("permit");
  });

  it("no Later from the day before leaving, for done permits, or for other jobs", () => {
    const eve = at(2027, 2, 3);
    expect(laterUntil(permit(eve), planned.start_date, eve)).toBeNull();
    const two = at(2027, 2, 2);
    expect(laterUntil(permit(two), planned.start_date, two)).toBe("2027-02-03");
    const got = tripJobs(planned, { permits: [{ ...ilp, status: "received" }], savedOffline: false }, two).find((j) => j.kind === "permit")!;
    expect(laterUntil(got, planned.start_date, two)).toBeNull();
    expect(laterUntil(jobs(two).find((j) => j.kind === "nights")!, planned.start_date, two)).toBeNull();
  });

  it("when every open job is put off, the plain order stands (Next never goes blank)", () => {
    const now = at(2027, 2, 1);
    const all = Object.fromEntries(jobs(now).map((j) => [j.id, "2027-02-03"]));
    expect(nextJob(jobs(now), now, all)?.kind).toBe("permit");
  });
});
