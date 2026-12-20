import { test, expect } from "./fixtures";

/**
 * RR3b Tolls on the route: Mapbox marks the toll booths on the route, the app
 * prices them from NHAI's fees, and the trip cost becomes fuel + tolls.
 * This route has two booths: Pahammawlein (a known NHAI plaza, ₹80 in 2020 →
 * ₹105 today for a car) and one the fee file doesn't know (a typical fee, "≈").
 */
test("a car trip's budget adds the tolls on the route to fuel", async ({ page, isMobile }) => {
  test.skip(isMobile, "Same tab on the phone; checked by hand on the phone build.");
  await page.route(/api\.mapbox\.com\/directions\//, (route) =>
    route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: {
        code: "Ok",
        waypoints: [],
        routes: [
          {
            distance: 120000,
            duration: 14400,
            weight: 14400,
            weight_name: "auto",
            geometry: { type: "LineString", coordinates: [[92.79, 26.63], [92.3, 27.1], [91.86, 27.59]] },
            legs: [
              {
                distance: 120000,
                duration: 14400,
                summary: "NH6",
                weight: 14400,
                steps: [
                  {
                    name: "NH6",
                    distance: 60000,
                    duration: 7200,
                    maneuver: { instruction: "Head north", type: "depart", location: [92.79, 26.63] },
                    intersections: [
                      { location: [91.86049, 25.99328], toll_collection: { type: "toll_booth" } },
                      { location: [92.5, 26.9], toll_collection: { type: "toll_booth", name: "New Bridge Toll" } },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    }),
  );

  await page.goto("/plan?template=tawang-sela");
  await page.getByRole("tab", { name: "Budget" }).click();

  const tolls = page.getByTestId("tolls-section");
  await expect(tolls).toBeVisible();
  await expect(tolls.getByRole("listitem")).toHaveCount(2);
  await expect(tolls.getByRole("listitem").nth(0)).toContainText("Pahammawlein");
  await expect(tolls.getByRole("listitem").nth(0)).toContainText("₹105");
  // Not in NHAI's list: a typical fee, marked as such.
  await expect(tolls.getByRole("listitem").nth(1)).toContainText("New Bridge Toll");
  await expect(tolls.getByRole("listitem").nth(1)).toContainText("≈ ₹");
  await expect(tolls).toContainText(/≈ ₹[\d,]+/);
  await expect(tolls).toContainText("2 plazas · FASTag");
  await expect(tolls).toContainText(/Fuel \+ tolls: ₹[\d,]+/);
  // Vehicle not set: priced as a car, and the page says so.
  await expect(tolls).toContainText("by car (set your vehicle to change it)");

  // RR3b T2: the export carries the same tolls, in its budget and total.
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const preview = page.getByRole("dialog");
  await expect(preview.getByText("Export Preview")).toBeVisible();
  const row = preview.getByRole("row", { name: /Tolls \(estimated, 2 plazas, FASTag\)/ });
  await expect(row).toContainText("Pahammawlein ₹105");
  await expect(row).toContainText("New Bridge Toll ≈ ₹");
  await expect(preview.getByRole("row", { name: /Total Estimated/ })).toContainText(/₹[\d,]+/);
});
