import { describe, expect, it } from 'vitest';
import { routeStopsKey } from '@/lib/planner/routeKey';
import type { Waypoint } from '@/types';

const s: Waypoint = { id: 's', name: 'Guwahati', lat: 26.1233781, lng: 91.7770046, type: 'start' };
const v: Waypoint = { id: 'v', name: 'Dimapur', lat: 25.9, lng: 93.72, type: 'waypoint' };
const e: Waypoint = { id: 'e', name: 'Kohima', lat: 25.6751, lng: 94.1086, type: 'end' };

describe('routeStopsKey', () => {
  it('is the placed stops in riding order', () => {
    expect(routeStopsKey([s, v, e])).toBe('91.77700,26.12338;93.72000,25.90000;94.10860,25.67510');
    expect(routeStopsKey([e, v, s])).toBe(routeStopsKey([s, v, e]));
  });
  it('ignores names and empty stops, and is empty without both ends', () => {
    const blank: Waypoint = { id: 'b', name: '', lat: 0, lng: 0, type: 'waypoint' };
    expect(routeStopsKey([{ ...s, name: 'Home' }, blank, e])).toBe(routeStopsKey([s, e]));
    expect(routeStopsKey([s, { ...e, lat: 0, lng: 0 }])).toBe('');
  });
  it('changes when a stop moves', () => {
    expect(routeStopsKey([s, { ...v, lat: 25.91 }, e])).not.toBe(routeStopsKey([s, v, e]));
  });
});
