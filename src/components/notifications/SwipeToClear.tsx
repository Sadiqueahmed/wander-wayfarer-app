/**
 * Swipe a row left to clear it (R1.61d, the app's notifications): no × on every
 * row. Past 80px (or a quick flick) the row slides out and `onClear` runs;
 * less springs back. Vertical scrolling stays with the page (touch-action: pan-y),
 * and a drag never counts as a tap on the link inside.
 */
import { useRef, useState, type ReactNode, type PointerEvent } from "react";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

const THRESHOLD = 80;

interface Props {
  children: ReactNode;
  onClear: () => void;
  /** For tests and screen readers: what is being cleared. */
  label: string;
  className?: string;
}

const SwipeToClear = ({ children, onClear, label, className }: Props) => {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const horizontal = useRef(false);
  const dragged = useRef(false);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState(false);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    horizontal.current = false;
    dragged.current = false;
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    const x = e.clientX - s.x;
    const y = e.clientY - s.y;
    if (!horizontal.current) {
      if (Math.abs(x) < 8) return;
      // A mostly vertical move is a scroll: let it go.
      if (Math.abs(y) > Math.abs(x)) {
        start.current = null;
        return;
      }
      horizontal.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    dragged.current = true;
    setDx(Math.min(0, x));
  };

  const up = () => {
    const s = start.current;
    start.current = null;
    if (!s || !horizontal.current) return;
    const fast = Math.abs(dx) > 40 && Date.now() - s.t < 250;
    if (-dx >= THRESHOLD || fast) {
      setLeaving(true);
      window.setTimeout(onClear, 180);
    } else {
      setDx(0);
    }
  };

  return (
    <div className={cn("relative overflow-hidden", className)} data-testid="swipe-row" aria-label={label} role="group">
      <div className="absolute inset-0 flex items-center justify-end bg-destructive/15 pr-5 text-destructive" aria-hidden="true">
        <Trash2 className="h-5 w-5" />
      </div>
      <div
        className={cn("relative bg-background touch-pan-y", !start.current && "transition-transform duration-200")}
        style={{ transform: `translateX(${leaving ? "-100%" : `${dx}px`})` }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          start.current = null;
          setDx(0);
        }}
        onClickCapture={(e) => {
          // A swipe isn't a tap: don't open the notification.
          if (dragged.current) {
            e.preventDefault();
            e.stopPropagation();
            dragged.current = false;
          }
        }}
      >
        {children}
      </div>
    </div>
  );
};

export default SwipeToClear;
