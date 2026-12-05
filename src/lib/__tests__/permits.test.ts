import { describe, expect, it } from "vitest";
import { PERMIT_DATA, PERMIT_STATES, detectPermitStates, permitsFor, permitsLink, readPermitStates } from "@/data/permits";
import { STATE_GUIDES } from "@/data/stateGuides";
import { byUrgency, permitReminder, type PermitRecord } from "@/lib/permitReminder";
import { nextAction, permitFit, permitProgress, readTripDetails, tripPermitTotal } from "@/lib/permitFit";

describe("permit data", () => {
  it("has an entry for every state whose guide says a permit is needed", () => {
    for (const g of STATE_GUIDES.filter((g) => g.permits.indians !== "none")) {
      expect(PERMIT_DATA[g.state], g.state).toBeDefined();
      expect(PERMIT_DATA[g.state].requirements.length, g.state).toBeGreaterThan(0);
    }
  });

  it("links only to https pages", () => {
    for (const info of Object.values(PERMIT_DATA)) expect(info.officialLink).toMatch(/^https:\/\//);
  });

  it("lists all eight states", () => {
    expect(PERMIT_STATES).toHaveLength(8);
  });
});

describe("permitsFor", () => {
  it("gives Indian visitors the ILP with its portal, and nothing for Assam", () => {
    const [assam, arunachal] = permitsFor(["Assam", "Arunachal Pradesh"], "indian");
    expect(assam.need).toBe("none");
    expect(assam.apply).toBeUndefined();
    expect(arunachal.need).toBe("permit");
    expect(arunachal.name).toMatch(/eILP/);
    expect(arunachal.apply?.[0].url).toBe("https://eilp.arunachal.gov.in/");
    expect(arunachal.info?.requirements.length).toBeGreaterThan(0);
  });

  it("marks Sikkim as some areas only", () => {
    expect(permitsFor(["Sikkim"], "indian")[0].need).toBe("areas");
  });

  it("sends foreign nationals to e-FRRO, and Nagaland to its ILP portal too", () => {
    const [nagaland, meghalaya, sikkim] = permitsFor(["Nagaland", "Meghalaya", "Sikkim"], "foreign");
    expect(nagaland.need).toBe("permit");
    expect(nagaland.apply?.map((a) => a.url)).toEqual(["https://ilp.nagaland.gov.in/", "https://indianfrro.gov.in/frro/"]);
    expect(meghalaya.need).toBe("none");
    expect(sikkim.name).toMatch(/Restricted Area Permit/);
    expect(sikkim.need).toBe("permit");
  });

  it("skips unknown and repeated states", () => {
    expect(permitsFor(["Goa", "Nagaland", "Nagaland"], "indian").map((p) => p.guide.state)).toEqual(["Nagaland"]);
  });
});

describe("permit links", () => {
  it("round-trips states through the URL", () => {
    const link = permitsLink(["Arunachal Pradesh", "Nagaland"]);
    expect(link).toBe("/permits?states=arunachal-pradesh%2Cnagaland#check");
    const states = new URLSearchParams(link.split("?")[1].split("#")[0]).get("states");
    expect(readPermitStates(states)).toEqual(["Arunachal Pradesh", "Nagaland"]);
  });

  it("can land on a state's card instead of the top", () => {
    expect(permitsLink(["Nagaland"], undefined, "permit-nagaland")).toBe("/permits?states=nagaland#permit-nagaland");
  });

  it("accepts state names, ignores junk and repeats", () => {
    expect(readPermitStates("Sikkim,goa,sikkim")).toEqual(["Sikkim"]);
    expect(readPermitStates(null)).toEqual([]);
  });

  it("detects permit states from route addresses", () => {
    expect(detectPermitStates(["Tawang, Arunachal Pradesh, India", "Guwahati, Assam, India"])).toEqual(["Arunachal Pradesh"]);
  });
});

describe("permitReminder", () => {
  const now = new Date("2026-12-01T10:00:00Z");
  const base = { id: "1", state: "Nagaland", applied_date: null, received_date: null, expiry_date: null, trip_date: null } as const;

  it("warns a week out when nothing's been applied for", () => {
    expect(permitReminder({ ...base, status: "not_applied", trip_date: "2026-12-05" }, now)?.text).toBe("Your trip starts in 4 days and you haven't applied yet.");
    expect(permitReminder({ ...base, status: "not_applied", trip_date: "2026-12-20" }, now)).toBeNull();
  });

  it("warns when an applied permit hasn't come through before the trip", () => {
    expect(permitReminder({ ...base, status: "applied", trip_date: "2026-12-01" }, now)?.text).toBe("Your trip starts today; the permit hasn't come through yet.");
  });

  it("flags permits about to run out, and expired ones", () => {
    expect(permitReminder({ ...base, status: "received", expiry_date: "2026-12-02" }, now)).toEqual({ tone: "warn", text: "Expires in 1 day." });
    expect(permitReminder({ ...base, status: "received", expiry_date: "2026-11-30" }, now)?.tone).toBe("bad");
    expect(permitReminder({ ...base, status: "received", expiry_date: "2027-01-30" }, now)).toBeNull();
  });
});

describe("permitFit", () => {
  const arunachal = PERMIT_DATA["Arunachal Pradesh"];
  const nagaland = PERMIT_DATA["Nagaland"];

  it("picks the Arunachal fee tier by trip length and totals it for the group", () => {
    expect(permitFit(arunachal, { days: 3, riders: 2 })).toEqual({ each: 300, total: 600, tier: "Up to 3 days" });
    expect(permitFit(arunachal, { days: 10, riders: 3 })).toEqual({ each: 500, total: 1500, tier: "4–14 days" });
  });

  it("flags a trip longer than the permit covers, with what to do", () => {
    const fit = permitFit(arunachal, { days: 18 });
    expect(fit.each).toBeUndefined();
    expect(fit.tooShort?.maxDays).toBe(14);
    expect(fit.tooShort?.text).toMatch(/18 days; this permit covers up to 14\. Apply for a provisional eILP/);
  });

  it("knows a flat fee without a trip length, but not a tiered one", () => {
    expect(permitFit(nagaland, { riders: 4 })).toEqual({ each: 200, total: 800 });
    expect(permitFit(arunachal, { riders: 4 })).toEqual({});
  });

  it("leaves fees unknown where the portal shows them only when you apply", () => {
    expect(permitFit(PERMIT_DATA["Mizoram"], { days: 5, riders: 2 })).toEqual({});
    expect(tripPermitTotal([permitFit(nagaland, { days: 5, riders: 2 }), permitFit(PERMIT_DATA["Mizoram"], { days: 5 })])).toEqual({ known: 400, someUnknown: true });
  });

  it("reads trip details from the URL and drops junk", () => {
    expect(readTripDetails(new URLSearchParams("from=2026-12-20&days=18&riders=3"))).toEqual({ from: "2026-12-20", days: 18, riders: 3 });
    expect(readTripDetails(new URLSearchParams("from=soon&days=-2&riders=abc"))).toEqual({ from: undefined, days: undefined, riders: undefined });
    expect(readTripDetails(new URLSearchParams("days=500")).days).toBe(90);
  });
});

describe("permitProgress", () => {
  const needs = [
    { state: "Assam", need: "none" as const },
    { state: "Arunachal Pradesh", need: "permit" as const },
    { state: "Nagaland", need: "permit" as const },
    { state: "Sikkim", need: "areas" as const },
  ];

  it("counts only states that need a permit, and only 'Got it' as sorted", () => {
    const records = [
      { state: "Arunachal Pradesh", status: "received" },
      { state: "Nagaland", status: "applied" },
      { state: "Mizoram", status: "received" },
    ];
    expect(permitProgress(needs, records)).toEqual({ sorted: 1, total: 3, tracked: 2 });
  });

  it("is all zeros when nothing is tracked or nothing is needed", () => {
    expect(permitProgress(needs, [])).toEqual({ sorted: 0, total: 3, tracked: 0 });
    expect(permitProgress([{ state: "Assam", need: "none" }], [{ state: "Assam", status: "received" }])).toEqual({ sorted: 0, total: 0, tracked: 0 });
  });
});

describe("nextAction", () => {
  const items = [
    { state: "Assam", need: "none" as const },
    { state: "Arunachal Pradesh", need: "permit" as const, how: "Online" },
    { state: "Sikkim", need: "areas" as const, how: "Apply at least a day ahead" },
  ];

  it("flags a permit that doesn't cover the trip first", () => {
    const withShort = [...items, { state: "Mizoram", need: "permit" as const, tooShort: "Your trip is 20 days; this permit covers up to 15." }];
    expect(nextAction(withShort, [])).toMatchObject({ state: "Mizoram", tone: "warn" });
  });

  it("then the first permit not applied for, in trip order", () => {
    expect(nextAction(items, [])).toEqual({ state: "Arunachal Pradesh", text: "Online", tone: "info" });
    expect(nextAction(items, [{ state: "Arunachal Pradesh", status: "received" }])).toMatchObject({ state: "Sikkim", text: "Apply at least a day ahead" });
  });

  it("then one waiting to come through, then done; nothing when no permit is needed", () => {
    expect(nextAction(items, [{ state: "Arunachal Pradesh", status: "received" }, { state: "Sikkim", status: "applied" }])).toMatchObject({ state: "Sikkim", tone: "info" });
    expect(nextAction(items, [{ state: "Arunachal Pradesh", status: "received" }, { state: "Sikkim", status: "received" }])?.tone).toBe("done");
    expect(nextAction([{ state: "Assam", need: "none" }], [])).toBeNull();
  });
});

describe("byUrgency", () => {
  const now = new Date("2026-12-01T10:00:00Z");
  const row = (id: string, extra: Partial<PermitRecord>): PermitRecord => ({ id, state: "Nagaland", status: "not_applied", applied_date: null, received_date: null, expiry_date: null, trip_date: null, ...extra });
  it("puts expired first, then due soon, and keeps the rest in order", () => {
    const list = [row("calm1", {}), row("soon", { trip_date: "2026-12-04" }), row("calm2", { status: "applied" }), row("gone", { status: "expired" })];
    expect(byUrgency(list, now).map((p) => p.id)).toEqual(["gone", "soon", "calm1", "calm2"]);
  });
});
