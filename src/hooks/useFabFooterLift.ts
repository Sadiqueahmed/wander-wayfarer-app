import { useEffect, type RefObject } from "react";

/**
 * Keeps the floating buttons (Ask the guide, Report, Share a tip) above the
 * page footer instead of on top of its links (R1.2). Publishes how far the
 * footer reaches up into the viewport as `--fab-footer` on <html>; the
 * `.fab-offset` classes in index.css take the larger of that and their normal spot.
 */
export function useFabFooterLift(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      frame = 0;
      const reach = Math.max(0, window.innerHeight - el.getBoundingClientRect().top);
      root.style.setProperty("--fab-footer", `${Math.round(reach)}px`);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      resize.disconnect();
      root.style.removeProperty("--fab-footer");
    };
  }, [ref]);
}
