/**
 * Returns a stable default avatar URL for a user.
 * UI-Avatars with name initials. (Gravatar was dropped in P10.1: it sent an
 * MD5 hash of the email, which can often be reversed, to a third party.)
 * Use as a fallback when `profile.avatar_url` is null/empty.
 */

interface Opts {
  name?: string | null;
  size?: number;
}

export function getDefaultAvatar({ name, size = 256 }: Opts = {}): string {
  // The name only: no part of the email ever leaves the app.
  const label = encodeURIComponent((name || "Traveller").trim() || "U");
  return `https://ui-avatars.com/api/?name=${label}&background=9B4808&color=FFFDF9&size=${size}&bold=true`;
}

/** Convenience: resolve an avatar with sensible default. */
export function resolveAvatar(
  avatarUrl: string | null | undefined,
  opts: Opts = {}
): string {
  return avatarUrl || getDefaultAvatar(opts);
}