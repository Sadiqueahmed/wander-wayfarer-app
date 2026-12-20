/**
 * App push (P11.3) wired into the app: tapping a notification opens its page,
 * and a push that arrives while the app is open shows as a toast (Android only
 * shows it in the shade when the app isn't on screen). Renders nothing. On the
 * website it only marks a push-opened notification read (`?nid=`, R1.17).
 */
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { buzz } from "@/lib/native/haptics";
import { isNative } from "@/lib/native/platform";
import { startPush, syncPush } from "@/lib/native/push";
import { withNotificationId } from "@/lib/notifications";
import { useMarkReadFromPushLink } from "@/hooks/useNotifications";

const NativePushBridge = () => {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { user } = useAuth();
  const started = useRef<Promise<void> | null>(null);
  // Website and app: a push tap's `?nid=` marks that notification read.
  useMarkReadFromPushLink();
  // Listeners are added once; they read the latest page from here.
  const here = useRef(pathname);
  here.current = pathname;
  const query = useRef(search);
  query.current = search;

  useEffect(() => {
    if (!isNative() || started.current) return;
    started.current = startPush({
      onTap: (url) => navigate(url),
      onForeground: ({ title, body, data }) => {
        const sos = data.type === "sos";
        // N3b: a message in the chat that's already open shows up in the chat itself.
        if (data.kind === "msg" && data.conv && here.current === "/messages" && new URLSearchParams(query.current).get("chat") === data.conv) return;
        buzz(sos ? "sos" : "alert");
        // Ride Mode already shows the group's alerts on screen.
        if (!sos && here.current === "/road/ride") return;
        const url = data.url;
        // Opening it from the toast marks it read, like a tap in the shade.
        const to = url && data.id ? withNotificationId(url, data.id) : url;
        toast(title, {
          description: body,
          duration: sos ? 30_000 : 8_000,
          action: to?.startsWith("/") && url?.split("#")[0] !== here.current ? { label: "Open", onClick: () => navigate(to) } : undefined,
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
