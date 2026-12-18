import { Suspense, useEffect, useLayoutEffect, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion';
import { useAutoReveal } from '@/hooks/useAutoReveal';
import { RouteSkeleton, routeSkeletonVariant } from './RouteSkeletons';
import { isNative } from '@/lib/native/platform';
import { navMotion, type NavMotion } from '@/lib/native/navMotion';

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

/**
 * The app (P11.8 A3): quick and directional, like a native app. Tabs fade
 * through; opening a screen slides in from the right, back from the left.
 * `custom` is the NavMotion, passed to both the entering and the exiting page.
 */
const SLIDE = 28;
const appVariants: Variants = {
  initial: (m: NavMotion) => (m === 'tab' ? { opacity: 0 } : { opacity: 0, x: m === 'forward' ? SLIDE : -SLIDE }),
  enter: (m: NavMotion) => ({
    opacity: 1,
    x: 0,
    transition: { duration: m === 'tab' ? 0.18 : 0.26, ease: EASE_OUT_EXPO },
  }),
  exit: (m: NavMotion) =>
    m === 'tab'
      ? { opacity: 0, transition: { duration: 0.08, ease: [0.4, 0, 1, 1] } }
      : { opacity: 0, x: m === 'forward' ? -SLIDE / 2 : SLIDE / 2, transition: { duration: 0.1, ease: [0.4, 0, 1, 1] } },
};

const reducedVariants: Variants = {
  initial: { opacity: 0 },
  enter: { opacity: 1, transition: { duration: 0.15 } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
};

/** Routes that host full-bleed interactive maps/chat — skip scroll reveal there. */
const NO_REVEAL_PREFIXES = ['/plan', '/messages', '/road/ride'];

/** Skeleton shown while a lazily-loaded route chunk downloads, shaped like that page. */
export const RouteFallback = ({ pathname }: { pathname: string }) => (
  <RouteSkeleton variant={routeSkeletonVariant(pathname)} />
);

interface PageProps {
  children: ReactNode;
  pathname: string;
  motionKind: NavMotion;
}

const APP = isNative();

/** A single page wrapper: animates in/out and wires scroll reveal. */
function Page({ children, pathname, motionKind }: PageProps) {
  const reduce = useReducedMotion();
  const revealEnabled = !reduce && !NO_REVEAL_PREFIXES.some((p) => pathname.startsWith(p));
  const ref = useAutoReveal<HTMLDivElement>(revealEnabled);

  return (
    <motion.div
      ref={ref}
      data-page={pathname}
      variants={reduce ? reducedVariants : APP ? appVariants : pageVariants}
      custom={motionKind}
      initial="initial"
      animate="enter"
      exit="exit"
      // Ensures no lingering transform creates a containing block for fixed headers.
      onAnimationComplete={() => {
        if (ref.current) ref.current.style.transform = '';
      }}
    >
      <Suspense fallback={<RouteFallback pathname={pathname} />}>{children}</Suspense>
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
  const motionKind = navMotion(navType, location.pathname);

  // Take over scroll restoration so it doesn't fight the exit animation.
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  }, []);

  return (
    <AnimatePresence
      mode="wait"
      initial={false}
      custom={motionKind}
      onExitComplete={() => {
        if (navType !== 'POP' && !location.hash) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }}
    >
      <Page key={location.pathname} pathname={location.pathname} motionKind={motionKind}>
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
