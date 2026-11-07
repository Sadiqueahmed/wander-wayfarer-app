import { describe, expect, it } from 'vitest';
import { dayCount, formatDateRange, formatDistance, formatINR, formatPriceRange } from '../format';

describe('formatINR', () => {
  it('uses Indian digit grouping', () => {
    expect(formatINR(1500)).toBe('₹1,500');
    expect(formatINR(125000)).toBe('₹1,25,000');
  });
});

describe('formatPriceRange', () => {
  it('returns null with no price', () => expect(formatPriceRange(null, undefined)).toBeNull());
  it('shows a single price', () => {
    expect(formatPriceRange(1200)).toBe('₹1,200');
    expect(formatPriceRange(1200, 1200)).toBe('₹1,200');
  });
  it('shows a range low to high', () => {
    expect(formatPriceRange(1200, 2500)).toBe('₹1,200–₹2,500');
    expect(formatPriceRange(2500, 1200)).toBe('₹1,200–₹2,500');
  });
  it('handles a max-only price', () => expect(formatPriceRange(null, 900)).toBe('Up to ₹900'));
});

describe('formatDistance', () => {
  it('uses metres under 1 km', () => expect(formatDistance(0.85)).toBe('850 m'));
  it('keeps one decimal under 100 km', () => expect(formatDistance(12.44)).toBe('12.4 km'));
  it('rounds long distances', () => expect(formatDistance(1240.4)).toBe('1,240 km'));
});

describe('formatDateRange', () => {
  it('returns null with no dates', () => expect(formatDateRange(null, null)).toBeNull());
  it('formats a single day', () => expect(formatDateRange('2027-03-12')).toBe('12 Mar 2027'));
  it('collapses the same month', () => expect(formatDateRange('2027-03-12', '2027-03-15')).toBe('12–15 Mar 2027'));
  it('spans months', () => expect(formatDateRange('2027-02-28', '2027-03-03')).toBe('28 Feb – 3 Mar 2027'));
  it('spans years', () => expect(formatDateRange('2026-12-28', '2027-01-02')).toBe('28 Dec 2026 – 2 Jan 2027'));
});

describe('dayCount', () => {
  it('counts both ends', () => expect(dayCount('2027-03-12', '2027-03-15')).toBe(4));
  it('is null for a reversed range', () => expect(dayCount('2027-03-15', '2027-03-12')).toBeNull());
});

import { CATEGORICAL, categoricalFor } from '../palette';
describe('categoricalFor', () => {
  it('is stable and always from the palette', () => {
    expect(categoricalFor('abc')).toBe(categoricalFor('abc'));
    expect(CATEGORICAL).toContain(categoricalFor('some-user-id'));
  });
});
