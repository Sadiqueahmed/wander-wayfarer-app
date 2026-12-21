/** A small − n + box for the Ask sheets (S3, S4). Below `min` (when 0) reads "–": not said. */
import { Minus, Plus } from "lucide-react";

export default function Stepper({ label, value, min, onChange }: { label: string; value?: number; min: number; onChange: (v: number | undefined) => void }) {
  const n = value ?? 0;
  return (
    <div className="rounded-xl border border-border bg-card px-2.5 pb-1.5 pt-2">
      <span className="block text-xs text-muted-foreground">{label}</span>
      <div className="mt-0.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onChange(n - 1 <= min ? (min === 0 ? undefined : min) : n - 1)}
          disabled={n <= min}
          aria-label={`Fewer ${label.toLowerCase()}`}
          className="-ml-1 flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground active:bg-muted disabled:opacity-30"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <b className="text-base tabular-nums text-foreground" aria-live="polite">
          {value ?? "–"}
        </b>
        <button
          type="button"
          onClick={() => onChange(Math.min(n + 1, 30))}
          aria-label={`More ${label.toLowerCase()}`}
          className="-mr-1 flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground active:bg-muted"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
