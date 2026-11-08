import { describe, expect, it } from "vitest";
import { isEnquiryStatus, verificationState, verifiedHostLine, type VerificationRequestLite } from "@/lib/listings/host";

const ID = "aaaaaaaa-0000-4000-8000-000000000001";
const live = { id: ID, status: "verified", host_verified_at: null };
const req = (status: string, created_at: string, reason: string | null = null): VerificationRequestLite => ({
  listing_id: ID,
  status,
  reason,
  created_at,
});

describe("verifiedHostLine", () => {
  it("is null without the badge", () => {
    expect(verifiedHostLine({ host_verified_at: null, host_checks: [] })).toBeNull();
  });

  it("names the checks in a fixed order, with the month", () => {
    const line = verifiedHostLine({ host_verified_at: "2026-11-09T10:00:00Z", host_checks: ["visit", "id"] });
    expect(line).toMatch(/^ID and a visit checked by TripWeave, Nov 2026$/);
  });

  it("lists three checks with commas", () => {
    const line = verifiedHostLine({ host_verified_at: "2026-11-09T10:00:00Z", host_checks: ["registration", "visit", "id"] });
    expect(line).toMatch(/^ID, registration and a visit checked/);
  });

  it("ignores unknown checks", () => {
    expect(verifiedHostLine({ host_verified_at: "2026-11-09T10:00:00Z", host_checks: ["id", "selfie"] })).toMatch(/^ID checked/);
  });
});

describe("verificationState", () => {
  it("verified wins over any request history", () => {
    expect(verificationState({ ...live, host_verified_at: "2026-11-01" }, [req("rejected", "2026-11-02")])).toEqual({ kind: "verified" });
  });

  it("listings that aren't live can't ask", () => {
    expect(verificationState({ ...live, status: "pending" }, [])).toEqual({ kind: "not_live" });
  });

  it("a live listing with no requests is eligible", () => {
    expect(verificationState(live, [])).toEqual({ kind: "eligible" });
  });

  it("uses the latest request for this listing only", () => {
    const other = { ...req("pending", "2026-11-05"), listing_id: "other" };
    expect(verificationState(live, [req("rejected", "2026-11-01", "Blurry ID"), req("pending", "2026-11-03"), other])).toEqual({
      kind: "pending",
      since: "2026-11-03",
    });
    expect(verificationState(live, [req("pending", "2026-11-01"), req("rejected", "2026-11-03", "Name mismatch")])).toEqual({
      kind: "rejected",
      reason: "Name mismatch",
    });
  });

  it("a revoked badge shows the reason; an old approval after an owner change is eligible again", () => {
    expect(verificationState(live, [req("revoked", "2026-11-01", "Closed")])).toEqual({ kind: "revoked", reason: "Closed" });
    expect(verificationState(live, [req("approved", "2026-11-01")])).toEqual({ kind: "eligible" });
  });
});

describe("isEnquiryStatus", () => {
  it("accepts the four statuses only", () => {
    for (const s of ["pending", "replied", "booked", "closed"]) expect(isEnquiryStatus(s)).toBe(true);
    expect(isEnquiryStatus("paid")).toBe(false);
    expect(isEnquiryStatus("toString")).toBe(false);
  });
});
