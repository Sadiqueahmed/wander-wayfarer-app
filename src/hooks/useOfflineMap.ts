/**
 * Maps saved on the phone (P11.4). Reads run with networkMode "always" so
 * they work with no signal.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { LatLng } from "@/types";
import { deleteMap, getMapRecord, listMapRecords, type SavedMap } from "@/lib/offline/store";
import type { MapSaveProgress } from "@/lib/offline/saveMap";

export const offlineMapKeys = {
  all: ["offline-map"] as const,
  list: ["offline-map", "list"] as const,
  one: (owner: string) => ["offline-map", "one", owner] as const,
};

/** The saved map for a trip pack id or "ride:<id>", or null. */
export function useSavedMap(owner: string | null) {
  return useQuery({
    queryKey: offlineMapKeys.one(owner ?? ""),
    enabled: Boolean(owner),
    networkMode: "always",
    staleTime: Infinity,
    queryFn: async () => (await getMapRecord(owner!)) ?? null,
  });
}

export function useSavedMaps() {
  return useQuery({ queryKey: offlineMapKeys.list, networkMode: "always", staleTime: 60_000, queryFn: listMapRecords });
}

export function useSaveMap() {
  const qc = useQueryClient();
  const [progress, setProgress] = useState<MapSaveProgress | null>(null);
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: async ({ owner, line }: { owner: string; line: LatLng[] }): Promise<SavedMap> => {
      setProgress(null);
      // The downloader brings the PMTiles reader; load it only when a map is saved.
      const { saveMapForRoute } = await import("@/lib/offline/saveMap");
      return saveMapForRoute(owner, line, setProgress);
    },
    onSuccess: (m) => {
      qc.setQueryData(offlineMapKeys.one(m.id), m);
      void qc.invalidateQueries({ queryKey: offlineMapKeys.list });
    },
    onSettled: () => setProgress(null),
  });
  return { ...mutation, progress };
}

export function useDeleteMap() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (owner: string) => deleteMap(owner),
    onSuccess: () => qc.invalidateQueries({ queryKey: offlineMapKeys.all }),
  });
}

export const mbText = (bytes: number) => (bytes < 1_000_000 ? "under 1 MB" : `${Math.round(bytes / 1_000_000)} MB`);
