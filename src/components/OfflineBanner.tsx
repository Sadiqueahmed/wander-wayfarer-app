/**
 * OfflineBanner: when the connection drops, point to trips saved on this
 * device. Only shown if at least one trip is saved, and never on /offline itself.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { Link, useLocation } from "react-router-dom";
import { WifiOff } from "lucide-react";
import { listPacks } from "@/lib/offline/store";

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

const OfflineBanner = () => {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (online) return;
    listPacks()
      .then((p) => setCount(p.length))
      .catch(() => setCount(0));
  }, [online]);

  // Ride Mode shows its own offline state and uses the saved trip itself.
  if (online || count === 0 || pathname.startsWith("/offline") || pathname.startsWith("/road/ride") || pathname.startsWith("/watch/")) return null;

  return (
    <Link
      to="/offline"
      className="fixed top-safe inset-x-0 z-[70] flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium"
      style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
    >
      <WifiOff className="h-3.5 w-3.5" />
      No signal. Your {count === 1 ? "saved trip is" : `${count} saved trips are`} available offline →
    </Link>
  );
};

export default OfflineBanner;
