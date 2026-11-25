import { useLayoutEffect, type RefObject } from "react";

/**
 * Keeps the website footer below the first screen (R1.21b).
 *
 * While a page loads its data, the content is short, so the footer showed up
 * mid-screen and then jumped down when the content arrived (layout shift up to
 * 0.59 on home, posts and convoys). The spacer just above the footer is sized
 * so the footer never starts higher than the bottom of the viewport. When the
 * content grows, the spacer shrinks in the same frame, before paint, so
 * nothing on screen moves. Long pages get a 0px spacer.
 */
export function useFooterFloor(spacerRef: RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const spacer = spacerRef.current;
    if (!spacer) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      // The spacer's own top doesn't depend on its height, so this settles at once.
      const top = spacer.getBoundingClientRect().top + window.scrollY;
      const height = Math.max(0, Math.round(window.innerHeight - top));
      const next = `${height}px`;
      if (spacer.style.height !== next) spacer.style.height = next;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    // ResizeObserver callbacks run before paint, so content growth and the
    // spacer shrinking land in the same frame.
    const resize = new ResizeObserver(update);
    resize.observe(document.body);
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      resize.disconnect();
    };
  }, [spacerRef]);
}
