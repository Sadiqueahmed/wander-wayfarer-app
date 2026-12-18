import { describe, expect, it } from "vitest";
import { answerSample, samplePlaces } from "@/dev/sampleCafes";

const rest = (path: string) => new URL(`https://x.supabase.co/rest/v1/${path}`);
const OBJ = "application/vnd.pgrst.object+json";
const first = samplePlaces()[0];

describe("sample cafes request matching", () => {
  it("adds the samples to place lists, filtered by state", () => {
    const all = answerSample("GET", rest("destinations?select=*&order=name.asc"), "application/json");
    expect(all?.kind).toBe("append");
    expect(all && all.kind === "append" && all.rows).toHaveLength(9);
    const nagaland = answerSample("GET", rest("destinations?select=*&state=eq.Nagaland&id=neq.x"), "");
    expect(nagaland && nagaland.kind === "append" && nagaland.rows).toHaveLength(1);
    expect(answerSample("GET", rest("destinations?category=eq.lake"), "")).toBeNull();
  });

  it("answers a sample's page by slug as one object, and leaves real places alone", () => {
    const hit = answerSample("GET", rest(`destinations?select=*&slug=eq.${first.slug}`), OBJ);
    expect(hit).toEqual({ kind: "reply", status: 200, body: expect.objectContaining({ id: first.id, category: "cafe" }) });
    expect(answerSample("GET", rest("destinations?select=*&slug=eq.umiam-lake"), OBJ)).toBeNull();
  });

  it("answers cafe details from the samples, with no closed cafes", () => {
    expect(answerSample("GET", rest("cafe_details?select=destination_id&status=eq.closed_for_good"), "")).toEqual({
      kind: "reply",
      status: 200,
      body: [],
    });
    const some = answerSample("GET", rest(`cafe_details?select=*&destination_id=in.(${first.id},nope)`), "");
    expect(some && some.kind === "reply" && (some.body as unknown[]).length).toBe(1);
    const page = answerSample("GET", rest(`cafe_details?select=*&destination_id=eq.${first.id}`), OBJ);
    expect(page && page.kind === "reply" && page.body).toMatchObject({ destination_id: first.id, status: "open" });
  });

  it("never saves a Still open? answer for a sample cafe", () => {
    expect(answerSample("POST", rest("cafe_reports"), "", { destination_id: first.id, answer: "open" })).toEqual({
      kind: "reply",
      status: 201,
      body: [],
    });
    expect(answerSample("POST", rest("cafe_reports"), "", { destination_id: "real", answer: "open" })).toBeNull();
  });

  it("labels every sample as a sample", () => {
    expect(samplePlaces().every((p) => p.name.startsWith("Sample: ") && p.slug.startsWith("sample-"))).toBe(true);
  });
});
