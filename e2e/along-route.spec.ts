import { test, expect } from "./fixtures";

/**
 * R1.35 "Along your route": the Plan map's Fuel / Food / ATM / Help layer.
 * Nothing is fetched until the rider turns it on; places come from
 * OpenStreetMap through osm-overpass (mocked here) and only those within 2 km
 * of the route count. The mocked route runs 92.79,26.63 → 92.3,27.1 → 91.86,27.59.
 */
test.describe("Along your route", () => {
  test("turning the layer on lists only what's near the route, food only once asked", async ({ page, api, isMobile }) => {
    test.skip(isMobile, "The phone's Map sheet is checked by hand in this slice.");
    const kinds: string[] = [];
    api.fn("osm-overpass", ({ body }) => {
      const kind = (body as { kind: string }).kind;
      kinds.push(kind);
      const elements =
        kind === "food"
          ? [{ type: "node", id: 31, lat: 27.1004, lon: 92.3003, tags: { amenity: "restaurant", name: "Rupa Dhaba" } }]
          : [
              // On the road at the middle bend.
              { type: "node", id: 21, lat: 27.1002, lon: 92.3001, tags: { amenity: "fuel", name: "IOCL Rupa" } },
              // 20 km off the road: not "along" it.
              { type: "node", id: 22, lat: 27.25, lon: 92.5, tags: { amenity: "fuel", name: "Far Pump" } },
              { type: "node", id: 23, lat: 27.1003, lon: 92.3002, tags: { amenity: "atm", name: "SBI ATM" } },
            ];
      return { json: { elements } };
    });

    await page.goto("/plan?template=tawang-sela");
    const toggle = page.getByTestId("along-route-toggle");
    await expect(toggle).toBeVisible();
    // Off by default: nothing asked yet.
    expect(kinds).toEqual([]);

    // Tiles are blocked in tests, so the map's "Loading" cover stays over the chips: click through it.
    await toggle.dispatchEvent("click");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    const summary = page.getByTestId("along-route-summary");
    const chip = (name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });
    await expect(summary).toHaveText("1 fuel station within 2 km of your route");
    // The count sits in the chip.
    await expect(chip("Fuel")).toHaveText("Fuel1");
    expect(kinds).not.toContain("food");

    await chip("Food").dispatchEvent("click");
    await chip("ATM").dispatchEvent("click");
    await expect(summary).toHaveText("1 fuel station, 1 place to eat and 1 ATM within 2 km of your route");
    expect(kinds).toContain("food");

    // Fuel off: it leaves the summary.
    await chip("Fuel").dispatchEvent("click");
    await expect(summary).toHaveText(/^1 place to eat and 1 ATM within/);
  });

  test("the pump before a long stretch without fuel is marked as the last fuel", async ({ page, api, isMobile }) => {
    test.skip(isMobile, "The phone's Map sheet is checked by hand in this slice.");
    // One pump just after the start; nothing for the next ~140 km to the destination.
    api.fn("osm-overpass", ({ body }) => ({
      json: {
        elements:
          (body as { kind: string }).kind === "radar"
            ? [{ type: "node", id: 41, lat: 26.6352, lon: 92.7852, tags: { amenity: "fuel", name: "IOCL Start" } }]
            : [],
      },
    }));

    // Mapbox answers too, with nothing: last fuel is only shown once every source answered.
    await page.route(/api\.mapbox\.com\/search\/searchbox\/v1\/category\//, (route) =>
      route.fulfill({ json: { type: "FeatureCollection", features: [] }, headers: { "access-control-allow-origin": "*" } }),
    );

    await page.goto("/plan?template=tawang-sela");
    await page.getByTestId("along-route-toggle").dispatchEvent("click");
    await expect(page.getByTestId("along-route-summary")).toHaveText("1 fuel station within 2 km of your route");
    await expect(page.getByTestId("along-route-last-fuel")).toHaveText(/^Last fuel for 1[34]\d km at IOCL Start, km [01] of 1[34]\d/);
  });

  test("no last-fuel pin while a source hasn't answered: no false alarms", async ({ page, api, isMobile }) => {
    test.skip(isMobile, "The phone's Map sheet is checked by hand in this slice.");
    api.fn("osm-overpass", ({ body }) => ({
      json: { elements: (body as { kind: string }).kind === "radar" ? [{ type: "node", id: 41, lat: 26.6352, lon: 92.7852, tags: { amenity: "fuel", name: "IOCL Start" } }] : [] },
    }));
    // Mapbox search stays blocked (the default here), so it never answers.
    await page.goto("/plan?template=tawang-sela");
    await page.getByTestId("along-route-toggle").dispatchEvent("click");
    await expect(page.getByTestId("along-route-summary")).toHaveText("1 fuel station within 2 km of your route");
    await expect(page.getByTestId("along-route-note")).toHaveText("Some stretches couldn't be checked.");
    await expect(page.getByTestId("along-route-last-fuel")).toHaveCount(0);
  });
});
