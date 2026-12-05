import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/config/mapbox", () => ({
  MAPBOX_TOKEN: "pk.test",
  isMapboxConfigured: true,
  SEARCH_COUNTRY: "in",
  NORTHEAST_CENTER: [92.9376, 26.2006],
}));
const lastKnownFix = vi.fn();
vi.mock("@/lib/native/geo", () => ({ lastKnownFix: () => lastKnownFix() }));

import { isSuggestion, looksLikeQuery, resolvePlace, retrievePlace, suggestPlaces } from "@/lib/mapbox/geocoding";

const fetchMock = vi.fn();
const json = (body: unknown, ok = true, status = 200) =>
  Promise.resolve({ ok, status, json: () => Promise.resolve(body), text: () => Promise.resolve(JSON.stringify(body)) });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  lastKnownFix.mockReturnValue(null);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const suggestion = { mapbox_id: "mb1", name: "Dirang Dzong", full_address: "Dirang, 790101, India" };

describe("suggestPlaces", () => {
  it("asks Search Box with the session token, India and NE bias", async () => {
    fetchMock.mockReturnValueOnce(json({ suggestions: [suggestion] }));
    const { hits, failed } = await suggestPlaces("dirang dzong", { sessionToken: "s1" });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe("/search/searchbox/v1/suggest");
    expect(url.searchParams.get("session_token")).toBe("s1");
    expect(url.searchParams.get("country")).toBe("IN");
    expect(url.searchParams.get("proximity")).toBe("92.9376,26.2006");
    expect(failed).toBe(false);
    expect(hits.some((h) => isSuggestion(h) && h.mapboxId === "mb1" && h.address === "Dirang, 790101, India")).toBe(true);
  });

  it("biases toward the rider when we already know where they are", async () => {
    lastKnownFix.mockReturnValue({ lat: 27.5, lng: 92.1, accuracy: 10, t: Date.now() });
    fetchMock.mockReturnValueOnce(json({ suggestions: [] }));
    await suggestPlaces("petrol pump", { sessionToken: "s1" });
    expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get("proximity")).toBe("92.1,27.5");
  });

  it("puts the gazetteer first and drops a suggestion with the same name", async () => {
    fetchMock.mockReturnValueOnce(
      json({ suggestions: [{ mapbox_id: "mb2", name: "Sela Pass", full_address: "Dirang, India" }, suggestion] }),
    );
    const { hits } = await suggestPlaces("sela pass", { sessionToken: "s1" });
    expect(isSuggestion(hits[0])).toBe(false);
    expect(hits[0].name).toMatch(/sela pass/i);
    expect(hits.filter((h) => /^sela pass$/i.test(h.name))).toHaveLength(1);
  });

  it("leaves out category and brand rows", async () => {
    fetchMock.mockReturnValueOnce(
      json({ suggestions: [{ mapbox_id: "c1", name: "Surf Spot", feature_type: "category" }, { ...suggestion, feature_type: "poi" }] }),
    );
    const { hits } = await suggestPlaces("dirang surf", { sessionToken: "s1" });
    expect(hits.map((h) => h.name)).toEqual(["Dirang Dzong"]);
  });

  it("lists Northeast suggestions before the rest of India", async () => {
    fetchMock.mockReturnValueOnce(
      json({
        suggestions: [
          { mapbox_id: "wb", name: "Kisamat karala", full_address: "736168, India" },
          { mapbox_id: "ng", name: "Kisama Amphitheatre", full_address: "797006, India" },
        ],
      }),
    );
    const { hits } = await suggestPlaces("kisama amph", { sessionToken: "s1" });
    expect(hits.map((h) => h.name)).toEqual(["Kisama Amphitheatre", "Kisamat karala"]);
  });

  it("asks again without a half-typed last word when nothing in the Northeast came back", async () => {
    fetchMock
      .mockReturnValueOnce(json({ suggestions: [{ mapbox_id: "jh", name: "KINAMAD NEAR KV", full_address: "Latehar, 829206, India" }] }))
      .mockReturnValueOnce(json({ suggestions: [{ mapbox_id: "ng", name: "Qwxzk Amphitheatre", full_address: "797006, India" }] }));
    const { hits } = await suggestPlaces("qwxzk n", { sessionToken: "s1" });
    const [a, b] = fetchMock.mock.calls.map((c) => new URL(c[0]));
    expect(b.searchParams.get("q")).toBe("qwxzk");
    expect(b.searchParams.get("session_token")).toBe(a.searchParams.get("session_token"));
    // KINAMAD shares no word with "qwxzk", so it is hidden as junk.
    expect(hits.map((h) => h.name)).toEqual(["Qwxzk Amphitheatre"]);
  });

  it("finds Kisama from our own list", async () => {
    fetchMock.mockReturnValueOnce(json({ suggestions: [] }));
    const { hits } = await suggestPlaces("kisama", { sessionToken: "s1" });
    expect(hits[0]).toMatchObject({ name: "Kisama Heritage Village" });
    expect(isSuggestion(hits[0])).toBe(false);
  });

  it("hides loose matches that share no word with what was typed", async () => {
    fetchMock.mockReturnValue(
      json({ suggestions: [{ mapbox_id: "k", name: "Park Street Area", full_address: "Kolkata, Kolkata, West Bengal, India" }] }),
    );
    const { hits } = await suggestPlaces("Kapamodzü Peak", { sessionToken: "s1" });
    expect(hits).toEqual([]);
  });

  it("reports a failure when Mapbox is down and nothing local matched", async () => {
    fetchMock.mockReturnValueOnce(json({ message: "nope" }, false, 500));
    const { hits, failed } = await suggestPlaces("qwxzk", { sessionToken: "s1" });
    expect(hits).toEqual([]);
    expect(failed).toBe(true);
  });
});

describe("retrievePlace", () => {
  it("returns coordinates for the picked suggestion", async () => {
    fetchMock.mockReturnValueOnce(
      json({ features: [{ geometry: { coordinates: [92.24, 27.36] }, properties: { name: "Dirang Dzong", full_address: "Dirang, India" } }] }),
    );
    const got = await retrievePlace({ id: "mb1", mapboxId: "mb1", name: "Dirang Dzong", address: "x" }, "s1");
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe("/search/searchbox/v1/retrieve/mb1");
    expect(got).toEqual({ id: "mb1", name: "Dirang Dzong", address: "Dirang Dzong, Dirang, India", lat: 27.36, lng: 92.24 });
  });

  it("returns null when Mapbox has no coordinates", async () => {
    fetchMock.mockReturnValueOnce(json({ features: [] }));
    expect(await retrievePlace({ id: "mb1", mapboxId: "mb1", name: "a", address: "b" }, "s1")).toBeNull();
  });
});

describe("resolvePlace", () => {
  it("suggests then retrieves the top hit in one session", async () => {
    fetchMock
      .mockReturnValueOnce(json({ suggestions: [suggestion] }))
      .mockReturnValueOnce(json({ features: [{ geometry: { coordinates: [92.24, 27.36] }, properties: { name: "Dirang Dzong" } }] }));
    const got = await resolvePlace("dirang dzong qq");
    const [a, b] = fetchMock.mock.calls.map((c) => new URL(c[0]));
    expect(a.searchParams.get("session_token")).toBe(b.searchParams.get("session_token"));
    expect(got).toMatchObject({ lat: 27.36, lng: 92.24 });
  });
});

describe("looksLikeQuery", () => {
  const row = (name: string, address = "India") => ({ name, address });
  it("keeps close spellings and matches by address", () => {
    expect(looksLikeQuery("twang", row("Tawang"))).toBe(true);
    expect(looksLikeQuery("cherapunji", row("Cherrapunji"))).toBe(true);
    expect(looksLikeQuery("kisama n", row("Kisama Heritage Village", "797006, India"))).toBe(true);
    expect(looksLikeQuery("petrol pump bomdila", row("Indian Oil", "Bomdila, 790001, India"))).toBe(true);
    expect(looksLikeQuery("pfütsero", row("Pfutsero Lake"))).toBe(true);
  });
  it("drops rows that share nothing with the query", () => {
    expect(looksLikeQuery("kapamodzu peak", row("Park Road", "Silchar, 788003, India"))).toBe(false);
    expect(looksLikeQuery("kapamodzü peak", row("Park Street Area", "Kolkata, West Bengal, India"))).toBe(false);
  });
  it("lets very short queries through", () => {
    expect(looksLikeQuery("ab", row("Anything"))).toBe(true);
  });
});
