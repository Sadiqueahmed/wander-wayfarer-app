/**
 * Explore's phone list as a draggable sheet over the map strip (R1.52). Drag
 * the grip (the handle and the title) down for more map, up for the list.
 * What moves is the map's height; the page scroll stays the page's, so the
 * list scrolls as before. Once the map is at its smallest, dragging up keeps
 * going as a page scroll, and dragging down on a scrolled page scrolls back
 * to the top first.
 *
 * Smooth (R1.53): a drag never goes through React. Each frame writes the
 * strip's height straight onto the element; React hears only where it comes
 * to rest. (Before, every finger move re-rendered the whole Explore page.)
 *
 * Alive (R1.54): the map follows the sheet live (a `SheetFollower`: it slides
 * and leans in with the finger), the sheet rubber-bands past the bottom,
 * settles with a small spring, and the phone ticks when it lands somewhere new.
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { buzz } from "@/lib/native/haptics";
import { restingSnap, rubberBand, snapHeights, type SnapId, type Snaps } from "@/lib/explore/sheetSnap";

/** The list's sheet overlaps the map's bottom edge by this much (-mt-6). */
export const OVERLAP = 24;

/** The glide to a resting point: a touch of overshoot, then still. */
export const GLIDE_MS = 380;
export const GLIDE_EASE = "cubic-bezier(0.32, 1.25, 0.5, 1)";

/** Whatever moves with the sheet (the map): told where the sheet is, live and at rest. */
export interface SheetFollower {
  /** The sheet starts moving from the resting height `h`. */
  begin(h: number, snaps: Snaps): void;
  /** Show the sheet at height `h`; with `transition`, glide there. */
  preview(h: number, transition?: string): void;
  /** The sheet rests at `h`: make it real and drop the preview. */
  commit(h: number): void;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useMapSheet(enabled: boolean, follower?: RefObject<SheetFollower | null>) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [snap, setSnap] = useState<SnapId>("up");
  const [snaps, setSnaps] = useState<Snaps | null>(null);
  const drag = useRef<{ y: number; raw: number; h: number; t: number; v: number; moved: number; from: SnapId } | null>(null);
  // A glide in progress: where it lands, and the timer that makes it real.
  const gliding = useRef<{ h: number; timer: number } | null>(null);
  const frame = useRef(0);
  const snapsRef = useRef<Snaps | null>(null);
  const suppressClick = useRef(false);

  const measure = useCallback((): Snaps | null => {
    const el = stripRef.current;
    if (!el) return null;
    const strip = window.matchMedia("(min-width: 640px)").matches ? 288 : 224;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const nav = document.querySelector<HTMLElement>('nav[aria-label="Main"]');
    const navH = nav ? nav.getBoundingClientRect().height : 0;
    const s = snapHeights(strip, window.innerHeight - top - navH + OVERLAP);
    // Same numbers: keep the old object, so a tap doesn't re-render the page.
    const cur = snapsRef.current;
    if (cur && cur.up === s.up && cur.mid === s.mid && cur.down === s.down) return cur;
    snapsRef.current = s;
    setSnaps(s);
    return s;
  }, []);

  useEffect(() => {
    if (!enabled) return;
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [enabled, measure]);

  /** A glide still running: land it now (a new touch takes over from there). */
  const finishGlide = () => {
    const g = gliding.current;
    if (!g) return;
    gliding.current = null;
    window.clearTimeout(g.timer);
    const el = stripRef.current;
    if (el) {
      el.style.transition = "none";
      el.style.height = `${g.h}px`;
    }
    follower?.current?.commit(g.h);
  };

  /** Glide from the resting point `from` to `to`: the strip and its follower together, then rest. */
  const settle = useCallback(
    (from: SnapId, to: SnapId, s: Snaps) => {
      finishGlide();
      const h = s[to];
      const el = stripRef.current;
      const f = follower?.current;
      if (reducedMotion()) {
        if (el) {
          el.style.transition = "none";
          el.style.height = `${h}px`;
        }
        f?.commit(h);
      } else {
        if (el) {
          el.style.transition = `height ${GLIDE_MS}ms ${GLIDE_EASE}`;
          el.style.height = `${h}px`;
        }
        f?.preview(h, `transform ${GLIDE_MS}ms ${GLIDE_EASE}`);
        gliding.current = {
          h,
          timer: window.setTimeout(() => {
            gliding.current = null;
            follower?.current?.commit(h);
          }, GLIDE_MS + 20),
        };
      }
      if (from !== to) buzz("light");
      setSnap(to);
    },
    // finishGlide only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [follower],
  );

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const s = measure();
    if (!s) return;
    finishGlide();
    follower?.current?.begin(s[snap], s);
    drag.current = { y: e.clientY, raw: s[snap], h: s[snap], t: e.timeStamp, v: 0, moved: 0, from: snap };
    suppressClick.current = false;
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || !snaps) return;
    const dy = e.clientY - d.y;
    if (dy === 0) return;
    d.y = e.clientY;
    d.moved += Math.abs(dy);
    // A real drag (not a tap on the handle): keep the pointer even if it leaves the grip.
    if (d.moved > 6 && !suppressClick.current) {
      suppressClick.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    let raw = d.raw;
    if (dy > 0) {
      // Down: back to the top of the page first, then more map.
      if (window.scrollY > 0) window.scrollBy(0, -dy);
      else raw += dy;
    } else if (raw > snaps.up) {
      raw += dy;
    } else {
      // Up with the map already a strip: it's a page scroll.
      window.scrollBy(0, -dy);
    }
    raw = Math.max(snaps.up, raw);
    d.raw = raw;
    // Past the bottom it still gives, less and less (a rubber band), and springs back on release.
    const h = raw > snaps.down ? snaps.down + rubberBand(raw - snaps.down) : raw;
    const dt = Math.max(1, e.timeStamp - d.t);
    d.v = 0.7 * ((h - d.h) / dt) + 0.3 * d.v;
    d.t = e.timeStamp;
    d.h = h;
    // One write per frame, no transition while the finger holds it.
    const el = stripRef.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.transition = "none";
      el.style.height = `${h}px`;
      follower?.current?.preview(h);
    });
  };

  const onPointerEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !snaps || d.moved <= 6) return;
    cancelAnimationFrame(frame.current);
    // Glide to the resting point from wherever the finger let go. React may not touch the
    // height (the snap can be the same one it started at), so settle writes it too.
    settle(d.from, restingSnap(d.h, d.v, snaps), snaps);
  };

  /** The handle as a button: a tap opens the map, or brings the list back. */
  const toggle = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const s = measure();
    if (snap === "up" && window.scrollY > 0) window.scrollTo({ top: 0, behavior: "smooth" });
    const to = snap === "up" ? "down" : "up";
    if (!s) return setSnap(to);
    finishGlide();
    follower?.current?.begin(s[snap], s);
    settle(snap, to, s);
  };

  /** The strip's Map / List pill: straight to a resting point. */
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const snapTo = useCallback(
    (id: SnapId) => {
      const s = measure();
      if (id !== "up" && window.scrollY > 0) window.scrollTo({ top: 0, behavior: "smooth" });
      if (!s) return setSnap(id);
      const from = snapRef.current;
      if (from === id && !gliding.current) return;
      finishGlide();
      follower?.current?.begin(s[from], s);
      settle(from, id, s);
    },
    // finishGlide only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [measure, settle, follower],
  );

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      if (gliding.current) window.clearTimeout(gliding.current.timer);
    },
    [],
  );

  const height = enabled ? snaps?.[snap] : undefined;
  return {
    stripRef,
    snap,
    /** The resting height in px, or undefined before it's measured (the CSS strip height applies). */
    height,
    /** The heights it rests at (null before it's measured). */
    snaps: enabled ? snaps : null,
    /** More than a strip: the map takes one-finger pans. */
    open: height !== undefined && snaps !== null && height > snaps.up + 40,
    gripProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      "data-no-pull": "",
      style: { touchAction: "none" as const },
    },
    toggle,
    snapTo,
  };
}
