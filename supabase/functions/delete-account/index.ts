/**
 * Delete your account (P8.4). Self-serve, from /me → Settings on the website
 * and in the app (Google Play requires an in-app path).
 *
 * Body: { confirm: "DELETE" }
 *
 * 1. The guard checks the caller is signed in; we act only on that user.
 * 2. Their files are removed from every bucket that stores files under
 *    `<user id>/…`. Listing photos stay: listings outlive their host and become
 *    claimable again (owner_id is SET NULL).
 * 3. The auth user is deleted. Foreign keys (migration 20261123120000) then
 *    delete their personal data and keep shared contributions without the name,
 *    as the privacy page says.
 * 4. A row in account_deletions records that it happened (date and file count,
 *    nothing personal).
 */
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsFor, guarded } from "../_shared/guard.ts";

/** Buckets whose files live under the owner's user id. */
const USER_BUCKETS = ["profile-images", "community-images", "permit-documents", "trip-diary", "trip-share"];
const PAGE = 100;

function reply(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsFor(req), "Content-Type": "application/json" } });
}

/** Every file path under `prefix` in a bucket, walking sub-folders. */
async function listAll(admin: SupabaseClient, bucket: string, prefix: string): Promise<string[]> {
  const out: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: PAGE, offset });
    if (error) throw new Error(`${bucket}: ${error.message}`);
    if (!data?.length) break;
    for (const item of data) {
      const path = `${prefix}/${item.name}`;
      // Folders come back without an id.
      if (item.id) out.push(path);
      else out.push(...(await listAll(admin, bucket, path)));
    }
    if (data.length < PAGE) break;
  }
  return out;
}

Deno.serve(
  guarded({ fn: "delete-account", auth: "user", dailyLimit: 5, maxBodyBytes: 1_000 }, async (req, { user }) => {
    if (req.method !== "POST") return reply(req, { error: "Use POST" }, 405);
    const body = await req.json().catch(() => null);
    if (body?.confirm !== "DELETE") return reply(req, { error: 'Type DELETE to confirm', code: "confirm_required" }, 400);

    const uid = user!.id;
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });

    // Files first: once the user is gone nothing ties these folders to anyone.
    let filesRemoved = 0;
    for (const bucket of USER_BUCKETS) {
      try {
        const paths = await listAll(admin, bucket, uid);
        for (let i = 0; i < paths.length; i += PAGE) {
          const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + PAGE));
          if (error) throw new Error(`${bucket}: ${error.message}`);
        }
        filesRemoved += paths.length;
      } catch (e) {
        // Stop before deleting the account, so the person can try again and no files are orphaned.
        console.error("[delete-account] storage", (e as Error).message);
        return reply(req, { error: "Couldn't remove your files. Nothing was deleted; try again.", code: "storage_failed" }, 500);
      }
    }

    const { error: delError } = await admin.auth.admin.deleteUser(uid);
    if (delError) {
      console.error("[delete-account] deleteUser", delError.message);
      return reply(req, { error: "Couldn't delete your account. Try again, or email us.", code: "delete_failed" }, 500);
    }

    const { error: logError } = await admin.from("account_deletions").insert({ files_removed: filesRemoved, via: "app" });
    if (logError) console.error("[delete-account] log", logError.message);

    return reply(req, { ok: true, files_removed: filesRemoved });
  }),
);
