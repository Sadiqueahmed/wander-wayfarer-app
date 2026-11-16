import { describe, expect, it } from "vitest";
import { mobile, parsePin, phone, rowsToStays, signal, stayId, yesNo } from "../../../scripts/lib/sheetStays.mjs";

const HEAD = ["Name *", "Type *", "Village or town *", "State *", "Google Maps location *", "Phone *", "WhatsApp (if different)", "Called and OK to list? *", "Source", "Host name", "Price per night from (₹)", "Price per night to (₹)", "Bike parking", "Hot water", "Fireplace / heating", "Phone signal", "Notes for riders"];

describe("sheet import: locations", () => {
  it("reads typed coordinates and Google Maps links", () => {
    expect(parsePin("25.6079608,94.103923").pin).toEqual({ lat: 25.607961, lng: 94.103923 });
    expect(parsePin("https://www.google.com/maps/place/X/@27.1,92.0,17z/data=!3d27.2735!4d92.4183").pin).toEqual({ lat: 27.2735, lng: 92.4183 });
    expect(parsePin("https://maps.google.com/?q=25.57,91.88").pin).toEqual({ lat: 25.57, lng: 91.88 });
  });

  it("keeps a pin outside the Northeast off the map", () => {
    const r = parsePin("20.6901121,75.2397291");
    expect(r.pin).toBeNull();
    expect(r.problem).toMatch(/outside the Northeast/);
    expect(parsePin("https://maps.app.goo.gl/AbC").problem).toMatch(/short link/);
    expect(parsePin("").pin).toBeNull();
  });
});

describe("sheet import: fields", () => {
  it("maps answers, signal and phones", () => {
    expect([yesNo("Yes"), yesNo("no"), yesNo("Don't know"), yesNo("")]).toEqual([true, false, null, null]);
    expect([signal("Good"), signal("Patchy"), signal("x")]).toEqual(["good", "patchy", "unknown"]);
    expect(phone("03794-223271")).toBe("03794 223271");
    expect(mobile("7629848784")).toBe("+91 7629848784");
    expect(mobile("03794 223271")).toBeNull();
    expect(stayId("Cedar Homestay")).toBe(stayId(" cedar homestay "));
  });

  it("takes complete rows, skips the example and incomplete ones", () => {
    const { stays, skipped, notes } = rowsToStays(
      [
        HEAD,
        ["EXAMPLE: Pine Hill", "Homestay", "Mawlynnong", "Meghalaya", "25.2, 91.9", "9876543210", "", "Yes"],
        ["Cedar Homestay", "Homestay", "Kipfüzha, Kigwema, Zakhama", "Nagaland", "25.6079608,94.103923", "6009533543", "", "Yes", "", "", "1,200", "", "Yes", "No", "", "Good"],
        ["No Call Yet", "Homestay", "Shillong", "Meghalaya", "25.57, 91.88", "9000000000", "", ""],
        ["Address Only", "Homestay", "Near a bridge, Some town", "Meghalaya", "", "9000000001", "", "Yes"],
      ],
      { "Cedar Homestay": "Kigwema" },
    );
    expect(stays).toHaveLength(1);
    expect(stays[0]).toMatchObject({
      name: "Cedar Homestay",
      village: "Kigwema",
      address: "Kipfüzha, Kigwema, Zakhama",
      latitude: 25.607961,
      host_whatsapp: "+91 6009533543",
      price_min: 1200,
      has_bike_parking: true,
      has_hot_water: false,
      has_fireplace: null,
      network_reliability: "good",
    });
    expect(skipped.map((s: { name: string }) => s.name)).toEqual(["No Call Yet", "Address Only"]);
    expect(notes).toEqual([]);
  });
});

import { addressLine } from "@/lib/listings/stays";

describe("listing address line", () => {
  it("skips hotels and resorts, even when called and OK", () => {
    const row = (name: string, type: string) => [name, type, "Kaliabor", "Assam", "", "8134905555", "", "Yes"];
    const { stays, skipped } = rowsToStays([HEAD, row("Koliabor Manor", "Resort hotel"), row("Hotel Ningtop", "Homestay")], {});
    expect(stays).toHaveLength(0);
    expect(skipped.map((s: { why: string }) => s.why)).toEqual([expect.stringMatching(/hotel\/resort/), expect.stringMatching(/hotel\/resort/)]);
  });

  it("adds the state only when the address doesn't already name it", () => {
    expect(addressLine({ address: "Kipfüzha, Kigwema, Zakhama, Nagaland 797006", village: "Kigwema", state: "Nagaland" })).toBe(
      "Kipfüzha, Kigwema, Zakhama, Nagaland 797006",
    );
    expect(addressLine({ address: "Old Market, Tawang", village: "Tawang", state: "Arunachal Pradesh" })).toBe("Old Market, Tawang, Arunachal Pradesh");
    expect(addressLine({ address: null, village: "Shyo", state: "Arunachal Pradesh" })).toBe("Shyo, Arunachal Pradesh");
  });
});
