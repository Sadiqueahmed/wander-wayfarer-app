import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface PresenceUser {
  user_id: string;
  name: string;
  avatar_url: string | null;
  color: string;
}

export interface RemoteCursor extends PresenceUser {
  x: number; // 0..1 relative to container
  y: number;
  at: number; // timestamp ms
}

const PALETTE = [
  "#ef4444", "#f97316", "#eab308", "#22c55e",
  "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899",
];

function colorFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/**
 * Live presence + cursor broadcast on a Supabase Realtime channel keyed by `tripKey`.
 * Returns the list of other viewers and a function to broadcast the local cursor.
 */
export function useTripPresence(tripKey: string | null, me: PresenceUser | null) {
  const [viewers, setViewers] = useState<PresenceUser[]>([]);
  const [cursors, setCursors] = useState<Record<string, RemoteCursor>>({});
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastSent = useRef(0);

  useEffect(() => {
    if (!tripKey || !me) return;
    const channel = supabase.channel(`trip-presence:${tripKey}`, {
      config: { presence: { key: me.user_id } },
    });
    channelRef.current = channel;

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState() as Record<string, PresenceUser[]>;
      const list: PresenceUser[] = [];
      for (const [uid, metas] of Object.entries(state)) {
        if (uid === me.user_id) continue;
        if (metas[0]) list.push(metas[0]);
      }
      setViewers(list);
    });

    channel.on("broadcast", { event: "cursor" }, ({ payload }) => {
      const c = payload as RemoteCursor;
      if (!c || c.user_id === me.user_id) return;
      setCursors((prev) => ({ ...prev, [c.user_id]: { ...c, at: Date.now() } }));
    });

    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track(me);
      }
    });

    // Sweep stale cursors every 3s
    const sweep = setInterval(() => {
      setCursors((prev) => {
        const now = Date.now();
        const next: Record<string, RemoteCursor> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (now - v.at < 8000) next[k] = v;
        }
        return next;
      });
    }, 3000);

    return () => {
      clearInterval(sweep);
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [tripKey, me?.user_id]);

  const broadcastCursor = useCallback((x: number, y: number) => {
    if (!channelRef.current || !me) return;
    const now = Date.now();
    if (now - lastSent.current < 60) return; // ~16fps throttle
    lastSent.current = now;
    channelRef.current.send({
      type: "broadcast",
      event: "cursor",
      payload: { ...me, x, y, at: now } as RemoteCursor,
    });
  }, [me]);

  return { viewers, cursors, broadcastCursor };
}

export { colorFor };