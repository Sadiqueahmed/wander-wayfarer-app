/**
 * Moments (24-hour stories): which ring a rider's face gets. "unseen" = a live
 * moment you haven't watched (a glowing ring), "seen" = all watched (grey),
 * null = nothing live. Your own moments work the same way, as on Instagram.
 */
export type MomentRingState = "unseen" | "seen" | null;

export interface MomentLike {
  id: string;
  user_id: string;
  created_at: string;
  expires_at: string;
  has_viewed?: boolean;
}

/** One rider's live moments, oldest first (the order they play in). */
export function liveMomentsOf<T extends MomentLike>(moments: readonly T[], userId: string, now: Date = new Date()): T[] {
  return moments
    .filter((m) => m.user_id === userId && new Date(m.expires_at).getTime() > now.getTime())
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function momentRing(moments: readonly MomentLike[], userId: string | null | undefined, now: Date = new Date()): MomentRingState {
  if (!userId) return null;
  const live = liveMomentsOf(moments, userId, now);
  if (live.length === 0) return null;
  return live.some((m) => !m.has_viewed) ? "unseen" : "seen";
}

/** Where playback starts: the first one not watched yet, else the beginning. */
export function firstUnseenIndex(moments: readonly MomentLike[]): number {
  const i = moments.findIndex((m) => !m.has_viewed);
  return i === -1 ? 0 : i;
}
