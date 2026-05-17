/**
 * Returns a stable default avatar URL for a user.
 * Priority: Gravatar (when email provided) → UI-Avatars with name initials.
 * Use as a fallback when `profile.avatar_url` is null/empty.
 */
import { md5 } from "@/utils/md5";

interface Opts {
  email?: string | null;
  name?: string | null;
  size?: number;
}

export function getDefaultAvatar({ email, name, size = 256 }: Opts = {}): string {
  const label = encodeURIComponent((name || email || "Traveller").trim() || "U");
  const uiAvatar = `https://ui-avatars.com/api/?name=${label}&background=random&color=fff&size=${size}&bold=true`;
  if (email) {
    const hash = md5(email.trim().toLowerCase());
    return `https://www.gravatar.com/avatar/${hash}?s=${size}&d=${encodeURIComponent(uiAvatar)}`;
  }
  return uiAvatar;
}

/** Convenience: resolve an avatar with sensible default. */
export function resolveAvatar(
  avatarUrl: string | null | undefined,
  opts: Opts = {}
): string {
  return avatarUrl || getDefaultAvatar(opts);
}