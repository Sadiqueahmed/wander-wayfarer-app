import { useEffect, useRef } from 'react';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { recordRealtime } from '@/lib/observability';

/* ------------------------------------------------------------------ */
/*  useRealtimeTable — generic Postgres-changes → React Query bridge   */
/*                                                                     */
/*  Instead of refetching entire queries, this hook patches the React  */
/*  Query cache in place using setQueryData.  Each table can declare   */
/*  an `idField`, the React Query keys it should patch, and optional   */
/*  transform functions for INSERT / UPDATE / DELETE events.           */
/* ------------------------------------------------------------------ */

export type CacheAction = 'prepend' | 'append' | 'upsert';

export interface RealtimeTableConfig<T extends Record<string, unknown> = Record<string, unknown>> {
  /** Postgres table to subscribe to. */
  table: string;
  /** Column used as unique id (default: 'id'). */
  idField?: keyof T & string;
  /** postgres_changes event filter (default: all). */
  event?: 'INSERT' | 'UPDATE' | 'DELETE' | '*';
  /** Server-side filter string, e.g. `user_id=eq.abc123`. */
  filter?: string;
  /** React Query key(s) to patch when a change arrives. */
  queryKeys: unknown[][];
  /** Where to place new rows in the list (default: 'prepend'). */
  insertAction?: CacheAction;
  /** Optional transform applied to the incoming row before patching. */
  transform?: (row: T) => T;
  /**
   * Optional callback fired AFTER the cache has been patched.
   * Useful for toasts, sounds, badges, etc.
   */
  onEvent?: (event: 'INSERT' | 'UPDATE' | 'DELETE', row: T) => void;
  /** Channel name override (default: auto-generated from table). */
  channelName?: string;
}

/**
 * Subscribes to Postgres realtime changes on a table and patches the
 * React Query cache in place — no refetch required.
 *
 * Handles both flat arrays and TanStack `InfiniteData` page structures.
 */
export function useRealtimeTable<T extends Record<string, unknown> = Record<string, unknown>>(
  config: RealtimeTableConfig<T>,
) {
  const queryClient = useQueryClient();
  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => {
    const {
      table,
      idField = 'id',
      event = '*',
      filter,
      queryKeys,
      insertAction = 'prepend',
      transform,
      onEvent,
      channelName,
    } = configRef.current;

    const chName = channelName ?? `rt-${table}`;

    /* ---- helpers -------------------------------------------------- */

    function getId(row: any): string | number | undefined {
      return row?.[idField];
    }

    function applyTransform(row: T): T {
      return transform ? transform(row) : row;
    }

    /** Patch a single React Query cache entry. */
    function patchCache(key: unknown[], eventType: 'INSERT' | 'UPDATE' | 'DELETE', row: T) {
      queryClient.setQueryData(key, (old: unknown) => {
        if (!old) return old;

        // ── InfiniteData shape ──
        if (isInfiniteData(old)) {
          return patchInfiniteData(old, eventType, row);
        }

        // ── Flat array shape ──
        if (Array.isArray(old)) {
          return patchArray(old, eventType, row);
        }

        return old;
      });
    }

    function isInfiniteData(v: unknown): v is InfiniteData<T[]> {
      return (
        v !== null &&
        typeof v === 'object' &&
        'pages' in (v as any) &&
        Array.isArray((v as any).pages)
      );
    }

    function patchArray(arr: T[], eventType: string, row: T): T[] {
      const rowId = getId(row);
      switch (eventType) {
        case 'INSERT': {
          if (arr.some((item) => getId(item) === rowId)) return arr; // dedup
          return insertAction === 'append' ? [...arr, row] : [row, ...arr];
        }
        case 'UPDATE':
          return arr.map((item) => (getId(item) === rowId ? { ...item, ...row } : item));
        case 'DELETE':
          return arr.filter((item) => getId(item) !== rowId);
        default:
          return arr;
      }
    }

    function patchInfiniteData(
      data: InfiniteData<T[]>,
      eventType: string,
      row: T,
    ): InfiniteData<T[]> {
      const rowId = getId(row);

      if (eventType === 'INSERT') {
        // Dedup across all pages
        if (data.pages.some((p) => p.some((item) => getId(item) === rowId))) return data;
        // Prepend to first page or append to last
        const pages = [...data.pages];
        const idx = insertAction === 'append' ? pages.length - 1 : 0;
        pages[idx] = insertAction === 'append' ? [...pages[idx], row] : [row, ...pages[idx]];
        return { ...data, pages };
      }

      return {
        ...data,
        pages: data.pages.map((page) => patchArray(page, eventType, row)),
      };
    }

    /* ---- subscription -------------------------------------------- */

    const channel = supabase
      .channel(chName)
      .on(
        'postgres_changes',
        {
          event,
          schema: 'public',
          table,
          ...(filter ? { filter } : {}),
        } as any,
        (payload: any) => {
          const evType = payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE';
          const raw = (evType === 'DELETE' ? payload.old : payload.new) as T;
          const row = applyTransform(raw);

          for (const key of queryKeys) {
            patchCache(key, evType, row);
          }

          onEvent?.(evType, row);
        },
      )
      .subscribe((status) => {
        recordRealtime(chName, status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
    // We intentionally depend on a serialised key list so the effect
    // re-runs when the keys change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient, JSON.stringify(config.queryKeys), config.table, config.filter]);
}
