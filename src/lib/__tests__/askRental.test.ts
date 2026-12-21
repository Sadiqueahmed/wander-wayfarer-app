import { describe, expect, it } from "vitest";
import { askRentalMessage, rentalStart, tripDays } from "@/lib/listings/askRental";

describe("rentalStart", () => {
  const trip = { start_date: "2027-01-03", end_date: "2027-01-07", travelers: 2 };
  it("starts from the agency's offer and the rider's trip", () => {
    expect(rentalStart({ vehicles: ["car", "bike"], driveMode: "both" }, trip)).toEqual({
      vehicle: "bike",
      drive: "self_drive",
      date: "2027-01-03",
      days: 5,
      people: 2,
      count: 2,
    });
  });
  it("a car for the group, a driver when that's all they do", () => {
    expect(rentalStart({ vehicles: ["car"], driveMode: "with_driver" }, trip)).toMatchObject({ vehicle: "car", drive: "with_driver", count: 1 });
  });
  it("starts empty with no trip", () => {
    expect(rentalStart({ vehicles: ["bike"], driveMode: "self_drive" }, null)).toEqual({
      vehicle: "bike",
      drive: "self_drive",
      date: undefined,
      days: undefined,
      people: undefined,
      count: undefined,
    });
  });
  it("counts days with both ends", () => {
    expect(tripDays("2027-01-03", "2027-01-03")).toBe(1);
    expect(tripDays("2027-01-05", "2027-01-03")).toBeUndefined();
    expect(tripDays(null, "2027-01-03")).toBeUndefined();
  });
});

describe("askRentalMessage", () => {
  it("says what, how and when, then the questions", () => {
    const msg = askRentalMessage({ vehicle: "bike", drive: "self_drive", count: 2, date: "2027-01-03", days: 5, people: 2 }, "TW-ABCDEFGH");
    expect(msg).toContain("Hi! Found you on Ridgeloom. We'd like to rent 2 bikes, self-drive, from 3 Jan for 5 days. We're 2 people.");
    expect(msg).toContain("Which bikes do you have, and what's the price a day?");
    expect(msg).toContain("(Ridgeloom ref TW-ABCDEFGH)");
  });
  it("leaves out what isn't known", () => {
    expect(askRentalMessage({ vehicle: "car", drive: "with_driver" })).toContain("We'd like to rent a car, with a driver.\n\n");
    expect(askRentalMessage({ vehicle: "car", drive: "with_driver" })).toContain("Are the driver's food and stay included?");
  });
});
