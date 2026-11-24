/**
 * R1.13 Find riders: the rules behind the Community search sheet.
 * The search itself runs in the database (`search_riders`); these decide when
 * to ask and how a result reads.
 */

export const MIN_SEARCH_CHARS = 2;
export const MAX_SEARCH_CHARS = 60;

export type Friendship = "none" | "sent" | "received" | "friends";

export interface RiderHit {
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  location: string | null;
  is_verified: boolean;
  mutual_count: number;
  shared_club: string | null;
  friendship: Friendship;
  request_id: string | null;
}

/** The term to search, or null while it's too short to be worth a query. Spaces collapse. */
export function riderSearchTerm(raw: string): string | null {
  const q = raw.replace(/\s+/g, " ").trim().slice(0, MAX_SEARCH_CHARS);
  return q.length >= MIN_SEARCH_CHARS ? q : null;
}

/** Anything the database returns that isn't one of the four states reads as "none". */
export function readFriendship(raw: string | null | undefined): Friendship {
  return raw === "sent" || raw === "received" || raw === "friends" ? raw : "none";
}

/**
 * The line under a rider's name that helps pick the right "Rahul":
 * mutual friends first, then a shared club, then their home town.
 * e.g. "2 mutual friends · Brahmaputra Riders", "Guwahati".
 */
export function riderContextLine(r: Pick<RiderHit, "mutual_count" | "shared_club" | "location">): string {
  const parts: string[] = [];
  const n = Math.max(0, Math.floor(r.mutual_count || 0));
  if (n > 0) parts.push(`${n} mutual friend${n === 1 ? "" : "s"}`);
  const club = r.shared_club?.trim();
  if (club) parts.push(club);
  const town = r.location?.trim();
  if (town && parts.length < 2) parts.push(town);
  return parts.join(" · ");
}

/** Matching letters in a name, for bold highlighting. Case-insensitive; null when not found. */
export function matchRange(name: string, term: string): [number, number] | null {
  const t = term.trim().toLowerCase();
  if (!t) return null;
  const i = name.toLowerCase().indexOf(t);
  return i < 0 ? null : [i, i + t.length];
}
