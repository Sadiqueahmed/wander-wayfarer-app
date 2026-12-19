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
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { clampHeight, restingSnap, snapHeights, type SnapId, type Snaps } from "@/lib/explore/sheetSnap";

/** The list's sheet overlaps the map's bottom edge by this much (-mt-6). */
const OVERLAP = 24;

export function useMapSheet(enabled: boolean) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [snap, setSnap] = useState<SnapId>("up");
  const [snaps, setSnaps] = useState<Snaps | null>(null);
  const drag = useRef<{ y: number; h: number; t: number; v: number; moved: number } | null>(null);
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

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const s = measure();
    if (!s) return;
    drag.current = { y: e.clientY, h: s[snap], t: e.timeStamp, v: 0, moved: 0 };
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
    let h = d.h;
    if (dy > 0) {
      // Down: back to the top of the page first, then more map.
      if (window.scrollY > 0) window.scrollBy(0, -dy);
      else h += dy;
    } else if (h > snaps.up) {
      h += dy;
    } else {
      // Up with the map already a strip: it's a page scroll.
      window.scrollBy(0, -dy);
    }
    h = clampHeight(h, snaps);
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
    });
  };

  const onPointerEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !snaps || d.moved <= 6) return;
    cancelAnimationFrame(frame.current);
    const next = restingSnap(d.h, d.v, snaps);
    // Glide to the resting point from wherever the finger let go. React may not touch the
    // height (the snap can be the same one it started at), so it's written here too.
    const el = stripRef.current;
    if (el) {
      el.style.transition = "";
      el.style.height = `${snaps[next]}px`;
    }
    setSnap(next);
  };

  /** The handle as a button: a tap opens the map, or brings the list back. */
  const toggle = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    measure();
    if (snap === "up" && window.scrollY > 0) window.scrollTo({ top: 0, behavior: "smooth" });
    setSnap((cur) => (cur === "up" ? "down" : "up"));
  };

  /** The strip's Map / List pill: straight to a resting point. */
  const snapTo = useCallback(
    (id: SnapId) => {
      measure();
      if (id !== "up" && window.scrollY > 0) window.scrollTo({ top: 0, behavior: "smooth" });
      setSnap(id);
    },
    [measure],
  );

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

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
