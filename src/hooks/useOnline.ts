import { useSyncExternalStore } from "react";
import { isOnline, onNetworkChange } from "@/lib/native/network";

/**
 * Whether the phone thinks it's online (a hint: "online" can still mean no
 * data). In the Android app this comes from the Network plugin (P11.1).
 */
export function useOnline() {
  return useSyncExternalStore(onNetworkChange, isOnline, () => true);
}
