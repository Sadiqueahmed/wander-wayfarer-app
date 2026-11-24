import { describe, expect, it } from "vitest";
import { postImagePath, wasEdited } from "@/hooks/useCommunityPosts";

describe("own post helpers (R1.18)", () => {
  it("finds a photo's path in the community-images bucket", () => {
    const url = "https://x.supabase.co/storage/v1/object/public/community-images/u1/p1/1700_0.jpg";
    expect(postImagePath(url)).toBe("u1/p1/1700_0.jpg");
    expect(postImagePath(`${url}?v=2`)).toBe("u1/p1/1700_0.jpg");
    expect(postImagePath("https://x.supabase.co/storage/v1/object/public/place-photos/a.jpg")).toBeNull();
  });

  it("calls a post edited only after the first minute", () => {
    const at = "2026-11-20T10:00:00Z";
    expect(wasEdited(at, at)).toBe(false);
    expect(wasEdited(at, "2026-11-20T10:00:30Z")).toBe(false);
    expect(wasEdited(at, "2026-11-20T10:05:00Z")).toBe(true);
    expect(wasEdited(at, null)).toBe(false);
  });
});
