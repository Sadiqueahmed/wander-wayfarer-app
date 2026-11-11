/**
 * "Save the map for offline" (P11.4): saves our own map tiles along a route so
 * the group map works with no signal. Shows nothing until our own tiles are
 * set up (VITE_MAP_TILES_URL), since Mapbox tiles may not be stored.
 */
import { formatDistanceToNow } from "date-fns";
import { Loader2, Map as MapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOnline } from "@/hooks/useOnline";
import { mbText, useSaveMap, useSavedMap } from "@/hooks/useOfflineMap";
import { isOfflineMapEngine } from "@/lib/map/engine";
import { TILE_MAX_ZOOM } from "@/lib/offline/tiles";
import type { LatLng } from "@/types";

interface Props {
  /** A trip pack id, or "ride:<id>" for a group ride's route. */
  owner: string;
  line: LatLng[] | null | undefined;
  className?: string;
}

const SaveMapButton = ({ owner, line, className }: Props) => {
  const online = useOnline();
  const saved = useSavedMap(isOfflineMapEngine ? owner : null);
  const save = useSaveMap();
  if (!isOfflineMapEngine || !line || line.length < 2) return null;

  const m = saved.data;
  const p = save.progress;
  return (
    <div className={className}>
      <p className="text-sm text-muted-foreground">
        {m
          ? `Map saved for offline ${formatDistanceToNow(new Date(m.savedAt), { addSuffix: true })} (${mbText(m.bytes)}).`
          : "Map not saved for offline. Without it the map is blank where there's no signal."}
        {m && m.maxZoom < TILE_MAX_ZOOM && " The route is long, so it's saved with less street detail."}
        {m && m.missed > 0 && ` ${m.missed} map piece${m.missed === 1 ? "" : "s"} didn't download; save again on good signal.`}
      </p>
      <Button
        type="button"
        variant="outline"
        className="mt-2 h-12 w-full text-base"
        disabled={!online || save.isPending}
        onClick={() => save.mutate({ owner, line })}
      >
        {save.isPending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <MapIcon className="h-5 w-5" aria-hidden="true" />}
        {save.isPending
          ? `Saving map… ${p && p.total > 0 ? `${Math.floor((p.done / p.total) * 100)}%` : ""}`
          : m
            ? "Update saved map"
            : "Save map for offline"}
      </Button>
      {save.isError && (
        <p className="mt-1 text-sm text-danger" role="alert">
          {(save.error as Error).message || "Couldn't save the map. Try again on good signal."}
        </p>
      )}
    </div>
  );
};

export default SaveMapButton;
