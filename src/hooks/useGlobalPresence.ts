import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { recordRealtime } from '@/lib/observability';

/* ------------------------------------------------------------------ */
/*  useGlobalPresence — app-wide Supabase Presence channel             */
/*                                                                     */
/*  Extends the existing heartbeat-based `usePresence` (which updates  */
/*  `profiles.last_seen_at`) with a live Supabase Presence channel so  */
/*  online/offline state propagates to all connected clients in real   */
/*  time. The hook exposes:                                            */
/*    - onlineUserIds:  Set of currently-online user IDs               */
/*    - isOnline(uid):  quick lookup                                   */
/*    - myStatus:       own connection status                          */
/* ------------------------------------------------------------------ */

const CHANNEL_NAME = 'tw-global-presence';
const HEARTBEAT_INTERVAL_MS = 30_000;

export interface PresenceState {
  user_id: string;
  full_name?: string;
  avatar_url?: string;
  online_at: string;
}

export function useGlobalPresence(currentUserId?: string | null) {
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [myStatus, setMyStatus] = useState<'connected' | 'disconnected'>('disconnected');
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const isOnline = useCallback(
    (uid: string) => onlineUserIds.has(uid),
    [onlineUserIds],
  );

  useEffect(() => {
    if (!currentUserId) return;

    const channel = supabase.channel(CHANNEL_NAME, {
      config: {
        presence: { key: currentUserId },
      },
    });
    channelRef.current = channel;

    const syncPresence = () => {
      const state = channel.presenceState<PresenceState>();
      const ids = new Set<string>();
      for (const key of Object.keys(state)) {
        // Each key maps to an array of presence payloads (one per tab)
        ids.add(key);
      }
      setOnlineUserIds(ids);
    };

    channel
      .on('presence', { event: 'sync' }, syncPresence)
      .on('presence', { event: 'join' }, ({ key }) => {
        setOnlineUserIds((prev) => {
          const next = new Set(prev);
          next.add(key);
          return next;
        });
      })
      .on('presence', { event: 'leave' }, ({ key }) => {
        setOnlineUserIds((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      })
      .subscribe(async (status) => {
        recordRealtime(CHANNEL_NAME, status);
        if (status === 'SUBSCRIBED') {
          setMyStatus('connected');
          await channel.track({
            user_id: currentUserId,
            online_at: new Date().toISOString(),
          } satisfies PresenceState);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setMyStatus('disconnected');
        }
      });

    // Periodic re-track to keep the server lease alive (Supabase presence
    // auto-removes after ~60s without a heartbeat).
    const timer = setInterval(() => {
      if (document.hidden) return;
      channel.track({
        user_id: currentUserId,
        online_at: new Date().toISOString(),
      } satisfies PresenceState);
    }, HEARTBEAT_INTERVAL_MS);

    const onVisibility = () => {
      if (!document.hidden) {
        channel.track({
          user_id: currentUserId,
          online_at: new Date().toISOString(),
        } satisfies PresenceState);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [currentUserId]);

  return { onlineUserIds, isOnline, myStatus };
}
