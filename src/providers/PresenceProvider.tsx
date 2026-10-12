import React, { createContext, useContext, useMemo } from 'react';
import { useGlobalPresence } from '@/hooks/useGlobalPresence';
import { useAuth } from '@/hooks/useAuth';

interface PresenceContextValue {
  onlineUserIds: Set<string>;
  isOnline: (uid: string) => boolean;
  myStatus: 'connected' | 'disconnected';
}

const PresenceContext = createContext<PresenceContextValue>({
  onlineUserIds: new Set(),
  isOnline: () => false,
  myStatus: 'disconnected',
});

/**
 * Mount once in App.tsx. Provides live online status to the entire component
 * tree via `usePresenceContext()`.
 */
export function PresenceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const presence = useGlobalPresence(user?.id);

  const value = useMemo<PresenceContextValue>(
    () => ({
      onlineUserIds: presence.onlineUserIds,
      isOnline: presence.isOnline,
      myStatus: presence.myStatus,
    }),
    [presence.onlineUserIds, presence.isOnline, presence.myStatus],
  );

  return (
    <PresenceContext.Provider value={value}>
      {children}
    </PresenceContext.Provider>
  );
}

export function usePresenceContext() {
  return useContext(PresenceContext);
}
