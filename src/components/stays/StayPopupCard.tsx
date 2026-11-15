/**
 * The stays map popup (P5.8 follow-up): a small card with the photo, name,
 * place and price, and three actions: Plan route (the planner with this stay
 * as the destination), Save, and View (the listing page). Rendered by React
 * into Mapbox's popup, so host-entered text is escaped like anywhere else.
 */
import { Link } from "react-router-dom";
import { ArrowRight, Navigation, X } from "lucide-react";
import { SaveButton } from "@/components/design";
import { formatPriceRange } from "@/lib/format";
import { placeLine } from "@/lib/listings/stays";
import { planLink } from "@/lib/planner/prefill";
import { stayLabel, type Stay } from "@/types/stay";
import { stayIcon } from "./stayDisplay";
import { cn } from "@/lib/utils";

const action =
  "inline-flex h-8 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

interface Props {
  stay: Stay;
  onOpen: (id: string) => void;
  /** Shows a close button (the phone card across the top of the map). */
  onClose?: () => void;
  className?: string;
}

const StayPopupCard = ({ stay, onOpen, onClose, className }: Props) => {
  const Icon = stayIcon(stay);
  const price = stay.price_min != null || stay.price_max != null ? formatPriceRange(stay.price_min, stay.price_max) : null;
  return (
    <div className={cn("relative w-64 overflow-hidden rounded-xl bg-card text-foreground", className)}>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-espresso shadow-sm"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {stay.image_url ? (
        <img src={stay.image_url} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
      ) : (
        <div className="flex h-14 items-center justify-center bg-gradient-to-br from-muted to-primary/[0.06]">
          <Icon className="h-5 w-5 text-muted-foreground/40" aria-hidden="true" />
        </div>
      )}
      <div className="space-y-2 p-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">{stayLabel(stay)}</p>
            <p className="font-display text-base font-semibold leading-snug">{stay.name}</p>
            <p className="truncate text-xs text-muted-foreground">{placeLine(stay)}</p>
          </div>
          <SaveButton kind="stay" id={stay.id} name={stay.name} className="shrink-0 border border-border bg-card" />
        </div>
        <p className="text-xs">
          <span className="text-muted-foreground">{price ? "Per night " : "Price "}</span>
          <span className="font-semibold tabular-nums">{price ?? "Ask host"}</span>
        </p>
        <div className="flex gap-2">
          <Link
            to={planLink({ to: placeLine(stay), lat: stay.latitude, lng: stay.longitude })}
            className={`${action} flex-1 bg-secondary text-secondary-foreground hover:opacity-90`}
          >
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            Plan route
          </Link>
          <button type="button" onClick={() => onOpen(stay.id)} className={`${action} flex-1 border border-border hover:bg-muted`}>
            View
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default StayPopupCard;
