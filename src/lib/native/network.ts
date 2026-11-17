/**
 * Whether the phone has a connection, for both the website and the app (P11.1).
 *
 * The Android WebView doesn't keep `navigator.onLine` or the online/offline
 * events up to date, so in the app the Capacitor Network plugin is the source.
 * On the website it's the browser's own flag. Either way it's a hint: "online"
 * can still mean a bar of signal and no data.
 */
import { Network } from "@capacitor/network";
import { isNative } from "./platform";

type Listener = (online: boolean) => void;

let online = typeof navigator === "undefined" || navigator.onLine !== false;
let started = false;
const listeners = new Set<Listener>();

function set(next: boolean) {
  if (next === online) return;
  online = next;
  listeners.forEach((l) => l(next));
}

function start() {
  if (started) return;
  if (isNative()) {
    started = true;
    void Network.getStatus()
      .then((s) => set(s.connected))
      .catch(() => {});
    void Network.addListener("networkStatusChange", (s) => set(s.connected));
  } else if (typeof window !== "undefined") {
    started = true;
    window.addEventListener("online", () => set(true));
    window.addEventListener("offline", () => set(false));
  }
}

/** The current state. */
export function isOnline(): boolean {
  start();
  return online;
}

/** Calls `listener` with the new state whenever it changes. Returns an unsubscribe. */
export function onNetworkChange(listener: Listener): () => void {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** For tests: put the module back to its first state. */
export function __resetNetworkForTests(value = true) {
  online = value;
  started = false;
  listeners.clear();
}
