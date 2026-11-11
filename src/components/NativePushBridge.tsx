/**
 * App push (P11.3) wired into the app: tapping a notification opens its page,
 * and a push that arrives while the app is open shows as a toast (Android only
 * shows it in the shade when the app isn't on screen). Renders nothing; does
 * nothing on the website.
 */
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { buzz } from "@/lib/native/haptics";
import { isNative } from "@/lib/native/platform";
import { startPush, syncPush } from "@/lib/native/push";

const NativePushBridge = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const started = useRef<Promise<void> | null>(null);
  // Listeners are added once; they read the latest page from here.
  const here = useRef(pathname);
  here.current = pathname;

  useEffect(() => {
    if (!isNative() || started.current) return;
    started.current = startPush({
      onTap: (url) => navigate(url),
      onForeground: ({ title, body, data }) => {
        const sos = data.type === "sos";
        buzz(sos ? "sos" : "alert");
        // Ride Mode already shows the group's alerts on screen.
        if (!sos && here.current === "/road/ride") return;
        const url = data.url;
        toast(title, {
          description: body,
          duration: sos ? 30_000 : 8_000,
          action: url?.startsWith("/") && url.split("#")[0] !== here.current ? { label: "Open", onClick: () => navigate(url) } : undefined,
        });
      },
    }).catch((err) => console.warn("[push] start failed:", err));
  }, [navigate]);

  const userId = user?.id;
  useEffect(() => {
    if (!isNative()) return;
    void (started.current ?? Promise.resolve()).then(() => syncPush(Boolean(userId))).catch(() => undefined);
  }, [userId]);

  return null;
};

export default NativePushBridge;
