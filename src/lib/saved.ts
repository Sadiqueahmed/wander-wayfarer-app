/**
 * Saved stays and places (P5.8 follow-up): a person's own shortlist in
 * `saved_items`, shown in /me → Saved. Pure helpers; tested in
 * src/lib/__tests__/saved.test.ts. useSaved (src/hooks/useSaved.ts) uses them.
 */

export type SavedKind = "stay" | "place";

export interface SavedRow {
  kind: SavedKind;
  item_id: string;
  created_at: string;
}

export const savedKeys = {
  all: (userId: string | undefined) => ["saved-items", userId ?? "signed-out"] as const,
};

/** Ids of one kind, newest save first. */
export function idsOf(rows: SavedRow[] | undefined, kind: SavedKind): string[] {
  return (rows ?? [])
    .filter((r) => r.kind === kind)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((r) => r.item_id);
}

/** The rows after a save or unsave, so the screen changes before the server answers. */
export function toggled(rows: SavedRow[] | undefined, kind: SavedKind, id: string, now = new Date().toISOString()): SavedRow[] {
  const list = rows ?? [];
  return list.some((r) => r.kind === kind && r.item_id === id)
    ? list.filter((r) => !(r.kind === kind && r.item_id === id))
    : [{ kind, item_id: id, created_at: now }, ...list];
}

/** Sign in, then come back to the same page. */
export function signInToSave(pathname: string, search = ""): string {
  return `/auth?redirect=${encodeURIComponent(pathname + search)}`;
}

/** Postgres "unique_violation": already saved (another tab or a double tap). */
export const isAlreadySaved = (e: { code?: string } | null | undefined) => e?.code === "23505";
