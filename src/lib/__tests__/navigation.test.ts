import { describe, expect, it } from 'vitest';
import { COMMUNITY, EXPLORE, HOME, ME, PLAN, isNavActive } from '@/config/navigation';

describe('isNavActive', () => {
  it('matches home only on /', () => {
    expect(isNavActive(HOME, '/')).toBe(true);
    expect(isNavActive(HOME, '/plan')).toBe(false);
  });
  it('matches sub-pages', () => {
    expect(isNavActive(EXPLORE, '/explore/abc')).toBe(true);
    expect(isNavActive(EXPLORE, '/cultures')).toBe(true);
    expect(isNavActive(PLAN, '/permits')).toBe(true);
    expect(isNavActive(COMMUNITY, '/guides/some-slug')).toBe(true);
    expect(isNavActive(COMMUNITY, '/stories/some-slug')).toBe(true);
    expect(isNavActive(ME, '/saved')).toBe(true);
  });
  it('does not match a path that only shares a prefix', () => {
    expect(isNavActive(EXPLORE, '/explorer')).toBe(false);
    expect(isNavActive(ME, '/messages')).toBe(false);
  });
});
