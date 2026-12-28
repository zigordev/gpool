import { describe, expect, it } from 'vitest';
import { keepersOf } from './keeper.ts';

const isKeeper = keepersOf(['Keeper@example.com', 'second@example.com']);

describe('the keeper of the match data', () => {
  it('is whoever signs in with an address on the list, however it is written', () => {
    expect(isKeeper({ email: 'keeper@example.com', emailVerified: true })).toBe(true);
    expect(isKeeper({ email: 'SECOND@example.com', emailVerified: true })).toBe(true);
  });

  it('is nobody whose address waits to be confirmed, because anyone can type an address', () => {
    expect(isKeeper({ email: 'keeper@example.com', emailVerified: false })).toBe(false);
  });

  it('is nobody else, and nobody at all while the list is empty', () => {
    expect(isKeeper({ email: 'ada@example.com', emailVerified: true })).toBe(false);
    expect(keepersOf([])({ email: 'keeper@example.com', emailVerified: true })).toBe(false);
  });
});
