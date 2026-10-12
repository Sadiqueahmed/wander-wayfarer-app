import { useEffect, useRef } from 'react';

/**
 * Selector for blocks that should reveal on scroll. Pages get this for free:
 * every <section> plus any element opting in with `data-reveal`.
 * Opt out with `data-no-reveal` on the element or any ancestor.
 */
const REVEAL_SELECTOR = 'section, [data-reveal]';

/**
 * Automatically fades/slides content into view as the user scrolls.
 * Only elements that start *below* the fold are hidden, so above-the-fold
 * content is never delayed and nothing flashes. Watches for late-rendered
 * (async-loaded) sections too.
 */
export function useAutoReveal<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const root = ref.current;
    if (!enabled || !root || typeof IntersectionObserver === 'undefined') return;

    const seen = new WeakSet<Element>();

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          el.classList.add('is-revealed');
          io.unobserve(el);
          // Drop the helper classes after the transition so nothing lingers
          // (e.g. transforms that would break position: sticky/fixed children).
          window.setTimeout(() => {
            el.classList.remove('reveal-pending', 'is-revealed');
          }, 900);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.06 },
    );

    const scan = () => {
      const fold = window.innerHeight;
      root.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        if (el.closest('[data-no-reveal]')) return;
        // Don't hide nested reveal targets twice.
        const parentTarget = el.parentElement?.closest(REVEAL_SELECTOR);
        if (parentTarget && root.contains(parentTarget) && parentTarget.classList.contains('reveal-pending')) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < fold * 0.92) return; // already visible — leave it alone
        el.classList.add('reveal-pending');
        io.observe(el);
      });
    };

    // Initial pass after the enter animation has laid things out.
    const t = window.setTimeout(scan, 60);

    let raf = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(scan);
    });
    mo.observe(root, { childList: true, subtree: true });

    return () => {
      window.clearTimeout(t);
      cancelAnimationFrame(raf);
      mo.disconnect();
      io.disconnect();
      root.querySelectorAll('.reveal-pending').forEach((el) => el.classList.remove('reveal-pending', 'is-revealed'));
    };
  }, [enabled]);

  return ref;
}
