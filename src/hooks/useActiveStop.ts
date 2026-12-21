import { useEffect, useState } from "react";
import { stopAnchor } from "@/lib/roadView";

/** Which stop card is in the middle of the screen. */
export function useActiveStop(count: number): number | null {
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const els = Array.from({ length: count }, (_, i) => document.getElementById(stopAnchor(i))).filter(Boolean) as HTMLElement[];
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const idx = (el: Element) => Number(el.id.replace("road-stop-", ""));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(idx(e.target));
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    // No stop card on screen at all (scrolled to the rest of the Northeast): no stop is lit.
    const onScreen = new Set<number>();
    const any = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) onScreen.add(idx(e.target));
        else onScreen.delete(idx(e.target));
      }
      if (onScreen.size === 0) setActive(null);
    });
    els.forEach((el) => {
      io.observe(el);
      any.observe(el);
    });
    return () => {
      io.disconnect();
      any.disconnect();
    };
  }, [count]);
  return active;
}

