import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Slim gradient progress bar that sweeps across the top of the viewport on
 * every route change — gives instant feedback that navigation happened.
 */
export function RouteProgress() {
  const { pathname } = useLocation();
  const [state, setState] = useState<'idle' | 'running' | 'done'>('idle');
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setState('running');
    const done = window.setTimeout(() => setState('done'), 420);
    const idle = window.setTimeout(() => setState('idle'), 900);
    return () => {
      window.clearTimeout(done);
      window.clearTimeout(idle);
    };
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]"
    >
      <div
        className="route-progress h-full origin-left"
        data-state={state}
      />
    </div>
  );
}

export default RouteProgress;
