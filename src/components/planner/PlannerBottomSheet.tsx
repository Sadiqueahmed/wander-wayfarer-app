/**
 * PlannerBottomSheet — Apple Maps-style draggable sheet over a full-screen map.
 * Three snap states: Peek (15%), Half (50%), Full (90%) of the viewport.
 * Drag the handle (or tap it / use arrow keys) to change state; the content
 * area scrolls independently and is sized to what's visible.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { animate, motion, useDragControls, useMotionValue, type PanInfo } from "framer-motion";

export type SheetSnap = "peek" | "half" | "full";

const SNAPS: Record<SheetSnap, number> = { peek: 0.15, half: 0.5, full: 0.9 };
const ORDER: SheetSnap[] = ["peek", "half", "full"];
/** The peek state must always show the handle and header. */
const MIN_PEEK_PX = 128;
const SPRING = { type: "spring", stiffness: 420, damping: 42 } as const;

function viewportH(): number {
  return typeof window === "undefined" ? 800 : window.visualViewport?.height ?? window.innerHeight;
}

interface Props {
  header: React.ReactNode;
  children: React.ReactNode;
  initialSnap?: SheetSnap;
  /** Bump to open the sheet to full height (the app's "+ Stop"). */
  expandSignal?: number;
  /** The sheet sits this many px above the bottom, over a fixed bar (the app's Save bar). */
  bottomOffset?: number;
}

const PlannerBottomSheet = ({ header, children, initialSnap = "half", expandSignal = 0, bottomOffset = 0 }: Props) => {
  const [screenH, setVh] = useState(viewportH);
  const vh = screenH - bottomOffset;
  const [snap, setSnap] = useState<SheetSnap>(initialSnap);
  const [headerH, setHeaderH] = useState(96);
  const headerRef = useRef<HTMLDivElement>(null);
  const controls = useDragControls();

  const sheetH = SNAPS.full * vh;
  const visible = useCallback((s: SheetSnap) => (s === "peek" ? Math.max(MIN_PEEK_PX, SNAPS.peek * vh) : SNAPS[s] * vh), [vh]);
  /** translateY that leaves `visible(s)` px of the sheet on screen. */
  const yFor = useCallback((s: SheetSnap) => sheetH - visible(s), [sheetH, visible]);

  const y = useMotionValue(yFor(initialSnap));

  useEffect(() => {
    const onResize = () => setVh(viewportH());
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => {
    if (!headerRef.current) return;
    const ro = new ResizeObserver(([entry]) => setHeaderH(entry.contentRect.height));
    ro.observe(headerRef.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (expandSignal) setSnap("full");
  }, [expandSignal]);

  // Re-settle on snap or viewport change.
  useEffect(() => {
    const a = animate(y, yFor(snap), SPRING);
    return () => a.stop();
  }, [snap, yFor, y]);

  const onDragEnd = (_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    // Project where a flick would land, then pick the nearest snap.
    const projected = y.get() + info.velocity.y * 0.2;
    const nearest = ORDER.reduce((best, s) =>
      Math.abs(yFor(s) - projected) < Math.abs(yFor(best) - projected) ? s : best,
    );
    setSnap(nearest);
    // Same snap as before: the effect won't re-run, so settle explicitly.
    if (nearest === snap) animate(y, yFor(nearest), SPRING);
  };

  const step = (dir: 1 | -1) => {
    const i = ORDER.indexOf(snap);
    setSnap(ORDER[Math.max(0, Math.min(ORDER.length - 1, i + dir))]);
  };

  return (
    <motion.div
      className="fixed inset-x-0 bottom-0 z-40 flex flex-col rounded-t-3xl shadow-[0_-8px_30px_hsl(var(--espresso)/0.18)]"
      style={{ height: sheetH, y, bottom: bottomOffset, background: "hsl(var(--background))" }}
      drag="y"
      dragControls={controls}
      dragListener={false}
      dragConstraints={{ top: yFor("full"), bottom: yFor("peek") }}
      dragElastic={0.08}
      dragMomentum={false}
      onDragEnd={onDragEnd}
      role="region"
      aria-label="Trip planner"
    >
      <div
        ref={headerRef}
        className="shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => controls.start(e)}
      >
        <button
          type="button"
          className="w-full flex h-10 items-center justify-center"
          aria-label={`Resize planner panel (currently ${snap === "peek" ? "minimized" : snap === "half" ? "half height" : "full height"})`}
          onClick={() => setSnap(snap === "full" ? "peek" : snap === "peek" ? "half" : "full")}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              step(1);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              step(-1);
            }
          }}
        >
          <span className="h-1.5 w-10 rounded-full bg-muted-foreground/30" />
        </button>
        <div className="px-4 pb-3">{header}</div>
      </div>

      <div
        className="flex-1 overflow-y-auto overscroll-contain px-4 pb-safe"
        style={{ maxHeight: Math.max(0, visible(snap) - headerH) }}
      >
        {children}
      </div>
    </motion.div>
  );
};

export default PlannerBottomSheet;
