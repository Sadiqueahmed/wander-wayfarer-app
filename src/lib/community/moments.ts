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

/** A photo moment shows for 5 s; a video plays to its end, up to the cap. */
export const PHOTO_MOMENT_MS = 5000;
export const MAX_MOMENT_VIDEO_SECONDS = 30;
export const MAX_MOMENT_VIDEO_MB = 40;

/** How long a moment stays on screen. Unknown or broken video lengths fall back to a photo's 5 s. */
export function momentDurationMs(mediaType: string, videoSeconds?: number | null): number {
  if (mediaType !== "video" || !videoSeconds || !Number.isFinite(videoSeconds) || videoSeconds <= 0) return PHOTO_MOMENT_MS;
  return Math.round(Math.min(videoSeconds, MAX_MOMENT_VIDEO_SECONDS) * 1000);
}

/** Why a video can't be a moment (too big or too long), or null when it's fine. */
export function momentVideoProblem(sizeBytes: number, seconds: number | null): string | null {
  if (sizeBytes > MAX_MOMENT_VIDEO_MB * 1024 * 1024) return `That video is too big. Moments take up to ${MAX_MOMENT_VIDEO_MB} MB.`;
  if (seconds !== null && seconds > MAX_MOMENT_VIDEO_SECONDS + 0.5) return `That video is too long. Moments take up to ${MAX_MOMENT_VIDEO_SECONDS} seconds.`;
  return null;
}

/** Reads a video's length in the browser and checks it. If the length can't be read, only the size is checked. */
export async function checkMomentVideo(file: File): Promise<string | null> {
  const seconds = await new Promise<number | null>((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    const done = (v: number | null) => {
      URL.revokeObjectURL(url);
      resolve(v);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = () => done(null);
    setTimeout(() => done(null), 5000);
    video.src = url;
  });
  return momentVideoProblem(file.size, seconds);
}
