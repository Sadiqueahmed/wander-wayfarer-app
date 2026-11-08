import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Read-only star row, e.g. 4 of 5. */
const Stars = ({ value, className }: { value: number; className?: string }) => (
  <span className={cn("inline-flex gap-0.5", className)} aria-label={`${value} out of 5`} role="img">
    {[1, 2, 3, 4, 5].map((s) => (
      <Star
        key={s}
        aria-hidden="true"
        className={cn("h-3.5 w-3.5", s <= Math.round(value) ? "fill-primary text-primary" : "text-muted-foreground/50")}
      />
    ))}
  </span>
);

/** Five tappable stars for a review form. */
export const StarPicker = ({ value, onChange }: { value: number; onChange: (n: number) => void }) => (
  <div className="flex gap-1" role="radiogroup" aria-label="Rating">
    {[1, 2, 3, 4, 5].map((s) => (
      <button
        key={s}
        type="button"
        role="radio"
        aria-checked={value === s}
        aria-label={`${s} star${s > 1 ? "s" : ""}`}
        onClick={() => onChange(s)}
        className="rounded p-1 transition-transform hover:scale-110"
      >
        <Star aria-hidden="true" className={cn("h-6 w-6", s <= value ? "fill-primary text-primary" : "text-muted-foreground")} />
      </button>
    ))}
  </div>
);

export default Stars;
