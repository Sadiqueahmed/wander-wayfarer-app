import { supabase } from "@/integrations/supabase/client";
import { recordError } from "./observability";
import { isOnline, onNetworkChange } from "./native/network";

/**
 * Minimal offline mutation queue. Writes that fail because the browser is
 * offline (or that callers explicitly enqueue) are stored in localStorage
 * and flushed when connectivity returns.
 *
 * Supported ops are append-only Supabase inserts. Updates/deletes are NOT
 * queued because they can conflict with concurrent edits; treat them as
 * realtime-only.
 */

const KEY = "tw_offline_queue";

type QueuedInsert = {
  id: string;
  kind: "insert";
  table: string;
  values: Record<string, unknown>;
  at: string;
};

function read(): QueuedInsert[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
function write(q: QueuedInsert[]) {
  try { localStorage.setItem(KEY, JSON.stringify(q.slice(-100))); } catch { /* quota */ }
}

export function enqueueInsert(table: string, values: Record<string, unknown>) {
  const q = read();
  q.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind: "insert",
    table,
    values,
    at: new Date().toISOString(),
  });
  write(q);
}

export function pendingCount() {
  return read().length;
}

/**
 * Postgres refusals that will fail the same way next time: data exceptions
 * (22), constraint violations (23), program limits such as rate limits (54)
 * and errors raised by triggers (P0001). Auth and network errors are retried.
 */
export function isRefused(error: { code?: string } | null | undefined): boolean {
  const code = error?.code ?? "";
  return /^(22|23|54)[0-9A-Z]{3}$/.test(code) || code === "P0001";
}

let flushing = false;
export async function flushQueue(): Promise<{ ok: number; failed: number }> {
  if (flushing || !isOnline()) return { ok: 0, failed: 0 };
  flushing = true;
  let ok = 0, failed = 0;
  try {
    const q = read();
    const remaining: QueuedInsert[] = [];
    for (const item of q) {
      try {
        // @ts-expect-error - table is dynamic
        const { error } = await supabase.from(item.table).insert(item.values);
        if (!error) ok++;
        else if (isRefused(error)) {
          // The server said no (bad data, a duplicate, a rate limit): retrying won't help.
          failed++;
          recordError(`offline-queue dropped ${item.table} insert: ${error.code} ${error.message}`);
        } else { remaining.push(item); failed++; }
      } catch (e: any) {
        remaining.push(item);
        failed++;
        recordError(`offline-queue flush failed: ${e?.message}`, e?.stack);
      }
    }
    write(remaining);
  } finally {
    flushing = false;
  }
  return { ok, failed };
}

export function initOfflineQueue() {
  onNetworkChange((online) => { if (online) void flushQueue(); });
  // Best-effort flush on load in case we missed the event
  if (isOnline()) void flushQueue();
}