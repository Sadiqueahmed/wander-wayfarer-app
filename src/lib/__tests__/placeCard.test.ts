import { describe, expect, it } from "vitest";
import { placeCardInfo } from "@/lib/explore/placeCard";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";

const place = (over: Partial<ExplorePlace> = {}): ExplorePlace => ({
  id: "p1",
  slug: "ziro-valley",
  name: "Ziro Valley",
  location: "Lower Subansiri",
  state: "Arunachal Pradesh",
  category: "valley",
  description: null,
  best_time: "Oct - Mar",
  biker_friendly: true,
  is_featured: false,
  images: ["/placeholder.svg", "/images/places/ziro.jpg"],
  image_credits: [null, { author: "A. Rider", license: "CC BY-SA 4.0", licenseUrl: "https://l", sourceUrl: "https://s" }],
  verification: "verified",
  lngLat: [93.8282, 27.5449],
  ...over,
});

describe("placeCardInfo", () => {
  it("uses the first real photo with its own credit", () => {
    const info = placeCardInfo(place());
    expect(info.image?.src).toBe("/images/places/ziro.jpg");
    expect(info.image?.credit?.author).toBe("A. Rider");
  });

  it("has no photo when only the placeholder is there", () => {
    expect(placeCardInfo(place({ images: ["/placeholder.svg"] })).image).toBeNull();
  });

  it("shows kind, state and a tidy season", () => {
    const info = placeCardInfo(place());
    expect(info.meta).toBe("Valley · Arunachal Pradesh");
    expect(info.season).toBe("Best Oct–Mar");
    expect(placeCardInfo(place({ best_time: "  " })).season).toBeNull();
  });

  it("gives a cafe no season (its card shows opening hours instead)", () => {
    const info = placeCardInfo(place({ category: "cafe", best_time: "Year-round" }));
    expect(info.meta).toBe("Cafe · Arunachal Pradesh");
    expect(info.season).toBeNull();
  });

  it("plans a trip straight to the place's coordinates, and views its page", () => {
    const info = placeCardInfo(place());
    const url = new URL(info.planHref, "https://x");
    expect(url.pathname).toBe("/plan");
    expect(url.searchParams.get("to")).toBe("Ziro Valley");
    expect(url.searchParams.get("toLat")).toBe("27.54490");
    expect(url.searchParams.get("toLng")).toBe("93.82820");
    expect(info.viewHref).toBe("/explore/ziro-valley");
  });

  it("marks rider-added places, and plans by name when there's no location", () => {
    const info = placeCardInfo(place({ verification: "community", lngLat: null }));
    expect(info.community).toBe(true);
    expect(new URL(info.planHref, "https://x").searchParams.has("toLat")).toBe(false);
  });
});
