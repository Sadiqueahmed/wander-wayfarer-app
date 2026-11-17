import { describe, expect, it } from "vitest";
import { scrubPath, scrubUrl } from "@/lib/telemetry/scrub";

describe("scrubPath (P10.2)", () => {
  it("hides share links, watch links, join codes and person ids", () => {
    expect(scrubPath("/t/spiti-loop-k3x9")).toBe("/t/[trip]");
    expect(scrubPath("/watch/abc123secret")).toBe("/watch/[link]");
    expect(scrubPath("/ride/join/QX7P2")).toBe("/ride/join/[code]");
    expect(scrubPath("/user/3f2b1c4d-1111-2222-3333-444455556666")).toBe("/user/[id]");
    expect(scrubPath("/community/post/42")).toBe("/community/post/[id]");
    expect(scrubPath("/community/9")).toBe("/community/[id]");
    expect(scrubPath("/host/listings/abc")).toBe("/host/listings/[id]");
  });

  it("keeps public content slugs", () => {
    expect(scrubPath("/explore/ziro-valley")).toBe("/explore/ziro-valley");
    expect(scrubPath("/stays/bamboo-hut-majuli")).toBe("/stays/bamboo-hut-majuli");
    expect(scrubPath("/")).toBe("/");
  });

  it("drops query strings and hashes", () => {
    expect(scrubPath("/plan?from=26.14,91.73&trip=abc#day-2")).toBe("/plan");
    expect(scrubPath("/privacy#cookies")).toBe("/privacy");
  });

  it("hides ids, long tokens and coordinates anywhere", () => {
    expect(scrubPath("/rest/v1/rpc/3f2b1c4d-1111-2222-3333-444455556666")).toBe("/rest/v1/rpc/[id]");
    expect(scrubPath("/x/AbCdEfGhIjKlMnOpQrStUvWx12")).toBe("/x/[token]");
    expect(scrubPath("/geocoding/v5/26.1445,91.7362.json")).toBe("/geocoding/v5/[coords].json");
    expect(scrubPath("/v4/mapbox.streets/12/3115/1722.vector.pbf")).toBe("/v4/mapbox.streets/[tile].vector.pbf");
    expect(scrubPath("/tiles/9/380/215@2x.png")).toBe("/tiles/[tile]@2x.png");
  });
});

describe("scrubUrl", () => {
  it("keeps the host and drops the query on other services", () => {
    expect(scrubUrl("https://api.mapbox.com/directions/v5/driving?access_token=pk.secret")).toBe(
      "https://api.mapbox.com/directions/v5/driving",
    );
    expect(scrubUrl("https://abc.supabase.co/rest/v1/trips?id=eq.5")).toBe("https://abc.supabase.co/rest/v1/trips");
  });

  it("passes through empty values", () => {
    expect(scrubUrl(undefined)).toBeUndefined();
  });
});
