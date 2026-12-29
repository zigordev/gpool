import { describe, expect, it } from 'vitest';
import { poolPath, shortIdIn } from './pools.ts';

describe('the address of a pool', () => {
  it('holds its short id, and then the place', () => {
    expect(poolPath('k7qp4dxm')).toBe('/p/k7qp4dxm');
    expect(poolPath('k7qp4dxm', '/matches')).toBe('/p/k7qp4dxm/matches');
  });

  it('says which pool a page belongs to, and nothing for a page of no pool', () => {
    expect(shortIdIn('/p/k7qp4dxm')).toBe('k7qp4dxm');
    expect(shortIdIn('/p/k7qp4dxm/history')).toBe('k7qp4dxm');
    for (const pathname of ['/', '/p', '/p/', '/pools', '/pools/new', '/account/p/k7qp4dxm']) {
      expect(shortIdIn(pathname)).toBeUndefined();
    }
  });
});
