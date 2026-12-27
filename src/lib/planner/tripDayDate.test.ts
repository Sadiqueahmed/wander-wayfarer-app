import { describe, expect, it } from 'vitest';
import { restampDays, tripDayIso } from './tripDayDate';

describe('tripDayIso', () => {
  it('the trip start wins over a stale stamped date', () => {
    expect(tripDayIso({ date: '2026-12-31' }, 0, '2026-12-28')).toBe('2026-12-28');
    expect(tripDayIso({ date: '2027-01-01' }, 1, '2026-12-28')).toBe('2026-12-29');
  });
  it('crosses month and year ends', () => {
    expect(tripDayIso({}, 4, '2026-12-30')).toBe('2027-01-03');
    expect(tripDayIso({}, 1, '2027-02-28')).toBe('2027-03-01');
  });
  it("no trip start: the day's own date", () => {
    expect(tripDayIso({ date: '2026-12-31' }, 3, '')).toBe('2026-12-31');
    expect(tripDayIso({ date: '2026-12-31T00:00:00.000Z' }, 0, null)).toBe('2026-12-31');
  });
  it('no dates at all: null', () => {
    expect(tripDayIso({}, 0, undefined)).toBeNull();
    expect(tripDayIso(null, 0, 'not a date')).toBeNull();
  });
});

describe('restampDays', () => {
  const days = [{ id: 'a', date: '2026-12-31' }, { id: 'b', date: '2027-01-01' }];
  it('re-dates the days from a moved start', () => {
    expect(restampDays(days, '2026-12-28').map((d) => d.date)).toEqual(['2026-12-28', '2026-12-29']);
  });
  it('the same array when nothing changes, or no start', () => {
    expect(restampDays(days, '2026-12-31')).toBe(days);
    expect(restampDays(days, '')).toBe(days);
  });
  it('keeps the rest of each day', () => {
    expect(restampDays(days, '2026-12-28')[1]).toEqual({ id: 'b', date: '2026-12-29' });
  });
});
