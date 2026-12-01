import { guarded } from "../_shared/guard.ts";
Deno.serve(guarded({ fn: 'vapid-public-key', auth: 'public' }, async (req) => {
  const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY");

  if (!VAPID_PUBLIC_KEY) {
    return new Response(
      JSON.stringify({ error: "VAPID public key not configured" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(
    JSON.stringify({ publicKey: VAPID_PUBLIC_KEY }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}));
