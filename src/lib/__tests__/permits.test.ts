import { describe, expect, it } from "vitest";
import { PERMIT_DATA, PERMIT_STATES, detectPermitStates, permitsFor, permitsLink, readPermitStates } from "@/data/permits";
import { STATE_GUIDES } from "@/data/stateGuides";
import { permitReminder } from "@/hooks/usePermitTracker";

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
