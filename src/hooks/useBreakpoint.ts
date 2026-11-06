import { useEffect, useState } from "react";

export type Breakpoint = "mobile" | "tablet" | "desktop";

const TABLET_MIN = 768;
const DESKTOP_MIN = 1024;

function current(): Breakpoint {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  return w >= DESKTOP_MIN ? "desktop" : w >= TABLET_MIN ? "tablet" : "mobile";
}

/** Mobile < 768px, tablet 768–1023px, desktop ≥ 1024px. Read synchronously on first render (no layout flash). */
export function useBreakpoint(): Breakpoint {
  const [bp, setBp] = useState<Breakpoint>(current);
  useEffect(() => {
    const queries = [`(min-width: ${TABLET_MIN}px)`, `(min-width: ${DESKTOP_MIN}px)`].map((q) => window.matchMedia(q));
    const onChange = () => setBp(current());
    queries.forEach((q) => q.addEventListener("change", onChange));
    return () => queries.forEach((q) => q.removeEventListener("change", onChange));
  }, []);
  return bp;
}
