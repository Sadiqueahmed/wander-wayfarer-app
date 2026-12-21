import { describe, expect, it } from "vitest";
import { beforeYouGo, monthSeasons, seasonFor } from "@/lib/events/year";

const f = (start_date: string, state: string, date_status = "confirmed") => ({ start_date, state, date_status });

describe("seasonFor", () => {
  it("snow only on the high-pass states, Dec to Feb", () => {
    expect(seasonFor(f("2027-02-07", "Arunachal Pradesh"))).toBe("snow");
    expect(seasonFor(f("2026-12-20", "Sikkim"))).toBe("snow");
    expect(seasonFor(f("2026-12-01", "Nagaland"))).toBeNull();
    expect(seasonFor(f("2027-03-05", "Arunachal Pradesh"))).toBeNull();
  });
  it("monsoon everywhere, Jun to Sep", () => {
    expect(seasonFor(f("2027-07-10", "Meghalaya"))).toBe("monsoon");
    expect(seasonFor(f("2027-09-30", "Arunachal Pradesh"))).toBe("monsoon");
    expect(seasonFor(f("2027-10-01", "Assam"))).toBeNull();
  });
});

describe("monthSeasons", () => {
  it("marks a month once per season, snow first", () => {
    expect(monthSeasons([f("2027-02-07", "Arunachal Pradesh"), f("2027-02-20", "Sikkim"), f("2027-02-10", "Assam")])).toEqual(["snow"]);
    expect(monthSeasons([f("2027-04-01", "Assam")])).toEqual([]);
  });
});

describe("beforeYouGo", () => {
  it("season first, then the permit, then unconfirmed dates", () => {
    expect(beforeYouGo(f("2027-02-07", "Arunachal Pradesh", "expected")).map((x) => x.text)).toEqual([
      "Snow can close the high passes",
      "Arunachal ILP needed",
      "Dates not confirmed yet",
    ]);
  });
  it("nothing to say for a confirmed festival in a permit-free state out of season", () => {
    expect(beforeYouGo(f("2027-04-14", "Assam"))).toEqual([]);
  });
});
