import { describe, expect, it } from "vitest";
import { isPlanned, pickCurrentTrip, statusToSave, tripStage } from "./tripStage";

const NOW = new Date(2027, 0, 10, 12); // 10 Jan 2027, local noon
const made = { start_location: "Guwahati", end_location: "Kohima", start_date: "2027-02-01", end_date: "2027-02-05", total_distance: 340 };

describe("isPlanned", () => {
  it("needs both ends, a route and a start date", () => {
    expect(isPlanned(made)).toBe(true);
    expect(isPlanned({ ...made, end_location: " " })).toBe(false);
    expect(isPlanned({ ...made, total_distance: 0 })).toBe(false);
    expect(isPlanned({ ...made, start_date: null })).toBe(false);
  });
});

describe("statusToSave", () => {
  it("moves draft to planned and back", () => {
    expect(statusToSave({ ...made, status: "draft" })).toBe("planned");
    expect(statusToSave({ ...made, start_date: null, status: "planned" })).toBe("draft");
  });
  it("never undoes We made it or a ride", () => {
    expect(statusToSave({ status: "completed" })).toBe("completed");
    expect(statusToSave({ status: "active" })).toBe("active");
  });
  it("maps the old 'planning' word", () => {
    expect(statusToSave({ ...made, status: "planning" })).toBe("planned");
  });
});

describe("tripStage", () => {
  it("draft until the plan is made", () => {
    expect(tripStage({ start_location: "Guwahati", status: "draft" }, NOW)).toBe("draft");
    expect(tripStage({ ...made, status: "draft" }, NOW)).toBe("planned");
  });
  it("a planned trip with no dates is not past", () => {
    expect(tripStage({ ...made, start_date: null, end_date: null, status: "planned" }, NOW)).toBe("draft");
  });
  it("on the road while today is inside the dates, ends included", () => {
    expect(tripStage({ ...made, start_date: "2027-01-10", end_date: "2027-01-12" }, NOW)).toBe("riding");
    expect(tripStage({ ...made, start_date: "2027-01-08", end_date: "2027-01-10" }, NOW)).toBe("riding");
    expect(tripStage({ ...made, start_date: "2027-01-10", end_date: null }, NOW)).toBe("riding");
  });
  it("past once the last day is gone, done when marked", () => {
    expect(tripStage({ ...made, start_date: "2027-01-01", end_date: "2027-01-09" }, NOW)).toBe("past");
    expect(tripStage({ ...made, start_date: "2027-01-01", end_date: "2027-01-09", status: "completed" }, NOW)).toBe("done");
  });
});

describe("pickCurrentTrip", () => {
  const t = (id: string, updated_at: string, extra: object) => ({ id, updated_at, ...made, status: "planned", ...extra });

  it("the trip on the road wins over a newer edit", () => {
    const trips = [t("new", "2027-01-09T10:00:00Z", {}), t("road", "2027-01-01T10:00:00Z", { start_date: "2027-01-09", end_date: "2027-01-11" })];
    expect(pickCurrentTrip(trips, NOW)?.id).toBe("road");
  });
  it("else the trip touched last that's still ahead", () => {
    const trips = [
      t("old", "2027-01-01T10:00:00Z", {}),
      t("draft", "2027-01-08T10:00:00Z", { status: "draft", start_date: null, end_date: null }),
      t("ended", "2027-01-09T10:00:00Z", { start_date: "2027-01-02", end_date: "2027-01-04" }),
      t("done", "2027-01-09T11:00:00Z", { status: "completed" }),
    ];
    expect(pickCurrentTrip(trips, NOW)?.id).toBe("draft");
  });
  it("none when every trip is behind you", () => {
    expect(pickCurrentTrip([t("ended", "2027-01-09T10:00:00Z", { start_date: "2027-01-02", end_date: "2027-01-04" })], NOW)).toBeNull();
  });
});
