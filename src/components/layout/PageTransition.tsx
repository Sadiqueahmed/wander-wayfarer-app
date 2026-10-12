import { Suspense, useEffect, useLayoutEffect, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion';
import { useAutoReveal } from '@/hooks/useAutoReveal';

/** Expo-out easing — fast start, long graceful settle. */
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

const pageVariants: Variants = {
  initial: { opacity: 0, y: 14 },
  enter: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.2, ease: [0.4, 0, 1, 1] },
  },
};

const reducedVariants: Variants = {
  initial: { opacity: 0 },
  enter: { opacity: 1, transition: { duration: 0.15 } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
};

/** Routes that host full-bleed interactive maps/chat — skip scroll reveal there. */
const NO_REVEAL_PREFIXES = ['/plan', '/messages', '/ai-planner'];

/** Branded skeleton shown while a lazily-loaded route chunk downloads. */
export const RouteFallback = () => (
  <div className="min-h-screen w-full bg-background" aria-busy="true" aria-label="Loading page">
    <div className="h-16 lg:h-[4.5rem]" />
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-6">
      <div className="skeleton-shimmer h-10 w-2/3 max-w-xl rounded-2xl" />
      <div className="skeleton-shimmer h-5 w-1/2 max-w-md rounded-xl" />
      <div className="grid gap-6 pt-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton-shimmer h-56 rounded-3xl" style={{ animationDelay: `${i * 80}ms` }} />
        ))}
      </div>
    </div>
  </div>
);

interface PageProps {
  children: ReactNode;
  pathname: string;
}

/** A single page wrapper: animates in/out and wires scroll reveal. */
function Page({ children, pathname }: PageProps) {
  const reduce = useReducedMotion();
  const revealEnabled = !reduce && !NO_REVEAL_PREFIXES.some((p) => pathname.startsWith(p));
  const ref = useAutoReveal<HTMLDivElement>(revealEnabled);

  return (
    <motion.div
      ref={ref}
      data-page={pathname}
      variants={reduce ? reducedVariants : pageVariants}
      initial="initial"
      animate="enter"
      exit="exit"
      // Ensures no lingering transform creates a containing block for fixed headers.
      onAnimationComplete={() => {
        if (ref.current) ref.current.style.transform = '';
      }}
    >
      <Suspense fallback={<RouteFallback />}>{children}</Suspense>
    </motion.div>
  );
}

/**
 * Wraps the app's <Routes> so every navigation gets a smooth
 * fade/slide transition, scroll-to-top on push, and scroll reveal.
 */
export function AnimatedRoutes({ children }: { children: (location: ReturnType<typeof useLocation>) => ReactNode }) {
  const location = useLocation();
  const navType = useNavigationType();

  // Take over scroll restoration so it doesn't fight the exit animation.
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  }, []);

  return (
    <AnimatePresence
      mode="wait"
      initial={false}
      onExitComplete={() => {
        if (navType !== 'POP' && !location.hash) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }}
    >
      <Page key={location.pathname} pathname={location.pathname}>
        {children(location)}
      </Page>
    </AnimatePresence>
  );
}

/** Scrolls to an in-page anchor after a route renders (e.g. /about#team). */
export function HashScroller() {
  const { hash, pathname } = useLocation();
  useLayoutEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const t = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 400);
    return () => window.clearTimeout(t);
  }, [hash, pathname]);
  return null;
}
