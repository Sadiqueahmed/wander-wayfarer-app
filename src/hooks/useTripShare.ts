import { publicOrigin } from '@/lib/native/platform';
import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { tripKeys } from '@/hooks/useTrips';
import { drawShareImage } from '@/lib/share/drawShareImage';
import { SHARE_BUCKET, makeShareSlug, shareFingerprint, sharePath, stopNames } from '@/lib/share/tripShare';
import type { Trip } from '@/types';
import { track } from "@/lib/telemetry/analytics";

/* ------------------------------------------------------------------ */
/*  Turn a saved trip's share link on or off (P4.5).                   */
/*  The link and its preview come from the saved trip, not the editor. */
/* ------------------------------------------------------------------ */

const placed = (t: Trip) => (t.trip_data?.waypoints ?? []).filter((w) => w.lat !== 0 && w.lng !== 0);

function fingerprintOf(t: Trip) {
  return shareFingerprint({
    title: t.title,
    stops: stopNames(placed(t)),
    days: t.trip_data?.dayPlans?.length ?? 0,
    km: t.trip_data?.routeData?.distance ?? t.total_distance ?? null,
  });
}

/** The preview image's path for this trip as it is now. */
const imagePath = (userId: string, slug: string, t: Trip) => `${userId}/${slug}-${fingerprintOf(t)}.jpg`;

async function uploadPreview(path: string, t: Trip) {
  const blob = await drawShareImage({
    title: t.title,
    stops: placed(t),
    route: t.trip_data?.routeData?.coordinates ?? [],
    days: t.trip_data?.dayPlans?.length ?? 0,
    distanceKm: t.trip_data?.routeData?.distance ?? t.total_distance ?? null,
  });
  const { error } = await supabase.storage.from(SHARE_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
}

export const shareUrlFor = (slug: string) => `${publicOrigin()}${sharePath(slug)}`;

export function useTripShare(trip: Trip | undefined) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  const write = useCallback(
    async (id: string, updates: Partial<Pick<Trip, 'is_public' | 'share_slug' | 'share_image'>>) => {
      const { data, error } = await supabase.from('trips').update(updates).eq('id', id).select().single();
      if (error) throw error;
      queryClient.setQueriesData<Trip[]>({ queryKey: tripKeys.lists() }, (old) =>
        old?.map((t) => (t.id === id ? { ...t, ...(data as unknown as Trip) } : t)),
      );
      return data as unknown as Trip;
    },
    [queryClient],
  );

  /** A new image only when what it shows has changed. Failures leave the old one in place. */
  const freshImage = useCallback(async (t: Trip, slug: string): Promise<string | null> => {
    const path = imagePath(t.user_id, slug, t);
    if (t.share_image === path) return path;
    try {
      await uploadPreview(path, t);
    } catch (err) {
      console.warn('[share] preview image failed', err);
      return t.share_image ?? null;
    }
    if (t.share_image) void supabase.storage.from(SHARE_BUCKET).remove([t.share_image]);
    return path;
  }, []);

  /** Turn the link on. Returns the link, or throws. */
  const enable = useCallback(async (): Promise<string> => {
    if (!trip) throw new Error('Save the trip first');
    setBusy(true);
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const slug = trip.share_slug ?? makeShareSlug(trip.title);
        const share_image = await freshImage(trip, slug);
        try {
          await write(trip.id, { is_public: true, share_slug: slug, share_image });
          track("trip_shared");
          return shareUrlFor(slug);
        } catch (err) {
          // Two trips drew the same slug: try another.
          if ((err as { code?: string }).code === '23505' && !trip.share_slug) continue;
          throw err;
        }
      }
      throw new Error("Couldn't make a link. Try again.");
    } finally {
      setBusy(false);
    }
  }, [trip, freshImage, write]);

  /** Turn the link off. The slug is kept, so turning it back on gives the same link. */
  const disable = useCallback(async () => {
    if (!trip) return;
    setBusy(true);
    try {
      await write(trip.id, { is_public: false });
    } finally {
      setBusy(false);
    }
  }, [trip, write]);

  /** Redraw the preview after the trip changed (called when the share dialog opens). */
  const refresh = useCallback(async () => {
    if (!trip?.is_public || !trip.share_slug) return;
    const path = await freshImage(trip, trip.share_slug);
    if (path && path !== trip.share_image) await write(trip.id, { share_image: path }).catch(() => undefined);
  }, [trip, freshImage, write]);

  const shared = Boolean(trip?.is_public && trip.share_slug);
  return { busy, shared, url: shared ? shareUrlFor(trip!.share_slug!) : null, enable, disable, refresh };
}
