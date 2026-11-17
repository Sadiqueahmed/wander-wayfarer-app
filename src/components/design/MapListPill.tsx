/**
 * Floating Map/List switch for list pages on phones (P5.8): bottom centre,
 * above the tabs, clear of the assistant bubble on the right.
 */
import { List, Map as MapIcon } from "lucide-react";

const MapListPill = ({ view, onToggle }: { view: "list" | "map"; onToggle: () => void }) => (
  <button
    type="button"
    onClick={onToggle}
    className="fixed fab-offset left-1/2 z-40 inline-flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-secondary px-5 text-sm font-semibold text-secondary-foreground shadow-lg active:scale-95"
  >
    {view === "map" ? <List className="h-4 w-4" aria-hidden="true" /> : <MapIcon className="h-4 w-4" aria-hidden="true" />}
    {view === "map" ? "List" : "Map"}
  </button>
);

export default MapListPill;
