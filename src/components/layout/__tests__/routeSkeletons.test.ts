import { describe, expect, it } from "vitest";
import { routeSkeletonVariant } from "../RouteSkeletons";

describe("routeSkeletonVariant", () => {
  it.each([
    ["/", "grid"],
    ["/explore", "grid"],
    ["/stays/", "grid"],
    ["/community", "grid"],
    ["/explore/tawang", "detail"],
    ["/stays/some-homestay", "detail"],
    ["/stories/my-ride", "detail"],
    ["/community/post/42", "detail"],
    ["/explore/state/nagaland", "detail"],
    ["/plan", "planner"],
    ["/t/abc123", "planner"],
    ["/auth", "form"],
    ["/stories/write", "form"],
    ["/explore/add", "form"],
    ["/host/listings/1", "form"],
    ["/me", "form"],
    ["/messages", "grid"],
  ])("%s → %s", (path, want) => {
    expect(routeSkeletonVariant(path)).toBe(want);
  });
});
