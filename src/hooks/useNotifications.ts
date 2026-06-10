import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  post_id: string | null;
  actor_id: string | null;
  is_read: boolean;
  created_at: string;
}

export const useNotifications = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const [userId, setUserId] = useState<string | null>(null);

  const fetchNotifications = useCallback(async (uid?: string) => {
    const id = uid ?? userId;
    if (!id) { setLoading(false); return; }

    const { data, error } = await supabase
      .from("notifications" as any)
      .select("*")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(20);

    if (!error && data) {
      const typed = data as unknown as Notification[];
      setNotifications(typed);
      setUnreadCount(typed.filter((n) => !n.is_read).length);
    }
    setLoading(false);
  }, [userId]);

  const markAsRead = async (id: string) => {
    await supabase
      .from("notifications" as any)
      .update({ is_read: true } as any)
      .eq("id", id);

    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllRead = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from("notifications" as any)
      .update({ is_read: true } as any)
      .eq("user_id", user.id)
      .eq("is_read", false);

    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const subscribe = (uid: string) => {
      // Server-side filter so we don't receive other users' rows
      channel = supabase
        .channel(`notifications:${uid}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` },
          (payload) => {
            const n = payload.new as unknown as Notification;
            setNotifications((prev) => (prev.some((p) => p.id === n.id) ? prev : [n, ...prev].slice(0, 20)));
            if (!n.is_read) setUnreadCount((c) => c + 1);
            toast({ title: n.title, description: n.body || undefined });
          },
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` },
          (payload) => {
            const n = payload.new as unknown as Notification;
            setNotifications((prev) => prev.map((p) => (p.id === n.id ? { ...p, ...n } : p)));
            // Recompute unread from current list
            setNotifications((prev) => {
              setUnreadCount(prev.filter((p) => !p.is_read).length);
              return prev;
            });
          },
        )
        .on(
          "postgres_changes",
          { event: "DELETE", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` },
          (payload) => {
            const oldId = (payload.old as any)?.id;
            if (!oldId) return;
            setNotifications((prev) => prev.filter((p) => p.id !== oldId));
          },
        )
        .subscribe();
    };

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (cancelled) return;
      if (user) {
        setUserId(user.id);
        fetchNotifications(user.id);
        subscribe(user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      if (channel) { supabase.removeChannel(channel); channel = null; }
      if (uid) {
        fetchNotifications(uid);
        subscribe(uid);
      } else {
        setNotifications([]);
        setUnreadCount(0);
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
      if (channel) supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { notifications, unreadCount, loading, markAsRead, markAllRead, refetch: fetchNotifications };
};
