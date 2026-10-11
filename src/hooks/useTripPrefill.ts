import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import type { TripState } from '@/hooks/useTripState';

/* ------------------------------------------------------------------ */
/*  Pre-fill trip data from URL search params                          */
/*  (festival links from NortheastCulturalMap and Hero search card)     */
/* ------------------------------------------------------------------ */

export function useTripPrefill(state: TripState) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  // Pre-fill from festival link (Northeast Cultural Map)
  useEffect(() => {
    const festival = searchParams.get('festival');
    if (!festival) return;

    const lat = parseFloat(searchParams.get('lat') || '0');
    const lng = parseFloat(searchParams.get('lng') || '0');
    const stateParam = searchParams.get('state') || '';
    const startMonth = parseInt(searchParams.get('startMonth') || '0');
    const startDay = parseInt(searchParams.get('startDay') || '1');
    const endMonth = parseInt(searchParams.get('endMonth') || '0');
    const endDay = parseInt(searchParams.get('endDay') || '1');

    const now = new Date();
    let year = now.getFullYear();
    const festStart = new Date(year, startMonth - 1, startDay);
    if (festStart < now) year += 1;

    const start = new Date(year, startMonth - 1, startDay);
    const end = new Date(year, endMonth - 1, endDay);
    const pad = (n: number) => String(n).padStart(2, '0');
    const fmtDate = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    state.setTripData(prev => ({
      ...prev,
      title: `${festival} Trip`,
      endLocation: `${festival}, ${stateParam}`,
      startDate: fmtDate(start),
      endDate: fmtDate(end),
    }));

    state.setWaypoints(prev => {
      const existing =
        prev.length > 0
          ? prev
          : [
              { id: 'start', name: '', lat: 0, lng: 0, type: 'start' as const },
              { id: 'end', name: '', lat: 0, lng: 0, type: 'end' as const },
            ];
      return existing.map(wp =>
        wp.type === 'end'
          ? { ...wp, name: `${festival}, ${stateParam}`, lat, lng }
          : wp,
      );
    });

    setSearchParams({}, { replace: true });

    toast({
      title: `🎉 ${festival}`,
      description: `Trip pre-filled for ${fmtDate(start)} → ${fmtDate(end)} in ${stateParam}. Set your starting point and plan your route!`,
    });
  }, []); // Run once on mount

  // Pre-fill from Hero search card
  useEffect(() => {
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const date = searchParams.get('date');
    const travelers = searchParams.get('travelers');

    if (!from && !to) return;

    state.setTripData(prev => ({
      ...prev,
      startLocation: from || prev.startLocation,
      endLocation: to || prev.endLocation,
      startDate: date || prev.startDate,
      travelers: travelers
        ? parseInt(travelers.replace('+', '')) || prev.travelers
        : prev.travelers,
    }));

    state.setWaypoints(prev => {
      const existing =
        prev.length > 0
          ? prev
          : [
              { id: 'start', name: '', lat: 0, lng: 0, type: 'start' as const },
              { id: 'end', name: '', lat: 0, lng: 0, type: 'end' as const },
            ];
      return existing.map(wp => {
        if (wp.type === 'start' && from) return { ...wp, name: from };
        if (wp.type === 'end' && to) return { ...wp, name: to };
        return wp;
      });
    });

    setSearchParams({}, { replace: true });
  }, []); // Run once on mount
}
