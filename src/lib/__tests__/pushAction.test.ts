import { describe, expect, it } from "vitest";
import { PUSH_ACTION_TTL_SECONDS, signPushAction, verifyPushAction } from "../../../supabase/functions/_shared/pushAction";

const SECRET = "service-role-key-for-tests";
const U = "11111111-1111-4111-8111-111111111111";
const C = "22222222-2222-4222-8222-222222222222";
const NOW = 1_800_000_000;

describe("push action tokens", () => {
  it("round-trips the rider and the chat", async () => {
    const t = await signPushAction(SECRET, U, C, NOW);
    expect(await verifyPushAction(SECRET, t, NOW + 60)).toEqual({ u: U, c: C, k: "chat", exp: NOW + PUSH_ACTION_TTL_SECONDS });
  });

  it("refuses a token signed with another key", async () => {
    const t = await signPushAction("other-key", U, C, NOW);
    expect(await verifyPushAction(SECRET, t, NOW)).toBeNull();
  });

  it("refuses an expired token", async () => {
    const t = await signPushAction(SECRET, U, C, NOW);
    expect(await verifyPushAction(SECRET, t, NOW + PUSH_ACTION_TTL_SECONDS + 1)).toBeNull();
  });

  it("refuses a token whose claims were changed", async () => {
    const t = await signPushAction(SECRET, U, C, NOW);
    const [, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ u: C, c: C, exp: NOW + 999 })).toString("base64url");
    expect(await verifyPushAction(SECRET, `${forged}.${sig}`, NOW)).toBeNull();
  });

  it("refuses junk", async () => {
    for (const bad of [undefined, 42, "", "a", "a.b.c", "!!.??", "x".repeat(700)]) {
      expect(await verifyPushAction(SECRET, bad, NOW)).toBeNull();
    }
  });

  it("refuses a validly signed token with bad ids", async () => {
    const t = await signPushAction(SECRET, "not-a-uuid", C, NOW);
    expect(await verifyPushAction(SECRET, t, NOW)).toBeNull();
  });

  it("carries what it's for (N3b-2); chat tokens keep their old shape", async () => {
    const rsvp = await signPushAction(SECRET, U, C, NOW, "rsvp");
    expect(await verifyPushAction(SECRET, rsvp, NOW)).toMatchObject({ u: U, c: C, k: "rsvp" });
    const friend = await signPushAction(SECRET, U, C, NOW, "friend");
    expect((await verifyPushAction(SECRET, friend, NOW))?.k).toBe("friend");
    const chat = await signPushAction(SECRET, U, C, NOW);
    expect(JSON.parse(Buffer.from(chat.split(".")[0], "base64url").toString())).not.toHaveProperty("k");
  });
});
