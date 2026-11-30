/**
 * The profile columns anyone, signed in or not, can read
 * (migration 20261225120000_anon_read_limits.sql). A signed-out request for
 * any other column (last_seen_at, preferences, hide_from_search) or for `*`
 * fails as a whole, so pages that work signed out ask for these only.
 */
export const PUBLIC_PROFILE_COLUMNS =
  "id, user_id, full_name, avatar_url, banner_url, bio, location, interest_tags, is_verified, completed_trips_count, eco_points, hidden_gems_visited, created_at, updated_at";

/** Readable by signed-in riders only. */
export const SIGNED_IN_PROFILE_COLUMNS = ["last_seen_at", "preferences", "hide_from_search"] as const;
