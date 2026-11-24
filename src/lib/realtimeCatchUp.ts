/**
 * Tracks the global realtime channel and says when to catch up.
 *
 * Changes made while the socket was down (phone asleep, app in the
 * background, weak signal) never arrive as events. So when live updates come
 * back after having worked and then dropped, the caller refetches what's on
 * screen. The first connect needs nothing: queries load fresh anyway.
 */
export function createCatchUpTracker() {
  let wasLive = false;
  let dropped = false;
  return {
    /** Feed every channel status; true means "refetch now". */
    onStatus(status: string): boolean {
      if (status === "SUBSCRIBED") {
        const catchUp = dropped;
        wasLive = true;
        dropped = false;
        return catchUp;
      }
      if (wasLive) dropped = true;
      return false;
    },
    get wasLive() {
      return wasLive;
    },
  };
}
