import type { QueryClient } from "@tanstack/react-query";

/**
 * Every cached view that shows who is a friend, who asked, and the
 * Add / Requested / Accept / Friends button. A friend change (mine, or the
 * other rider's arriving live) refreshes all of them, so no screen keeps
 * an old button until a reload.
 */
export const FRIEND_QUERY_ROOTS = [
  "friend-requests-incoming",
  "friends",
  "friendship-status",
  "mutual-friends",
  "rider-search",
] as const;

export function refreshFriendViews(queryClient: QueryClient) {
  for (const root of FRIEND_QUERY_ROOTS) queryClient.invalidateQueries({ queryKey: [root] });
}
