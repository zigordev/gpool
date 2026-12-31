import { describe, expect, it } from 'vitest';
import { isOrigin, originIn, shortOrigin, typedOrigin } from './origins.ts';

describe('the place that a team comes from', () => {
  it.each([
    ['1A', { from: 'first', place: '1', of: 'A' }, '1A'],
    ['2B', { from: 'second', place: '2', of: 'B' }, '2B'],
    ['3ADEF', { from: 'third', place: '3', of: 'A/D/E/F' }, '3A/D/E/F'],
    ['4C', { from: 'other', place: '4', of: 'C' }, '4C'],
    ['W37', { from: 'winner', place: 'W', of: '37' }, 'W37'],
    ['L101', { from: 'loser', place: 'L', of: '101' }, 'L101'],
  ] as const)('is read from its sign %s, and written in short', (sign, origin, short) => {
    expect(originIn(sign)).toEqual(origin);
    expect(shortOrigin(sign)).toBe(short);
    expect(typedOrigin(short)).toBe(sign);
    expect(isOrigin(sign)).toBe(true);
  });

  it('may be typed in small letters, with spaces and commas', () => {
    expect(typedOrigin(' 3 a, b / c ')).toBe('3ABC');
    expect(typedOrigin('w 37')).toBe('W37');
    expect(typedOrigin('  ')).toBe('');
  });

  it.each(['', 'A1', '1', 'W', 'W0', 'W1000', '0A', '1A2', 'X12', '10A'])('is not %j', (sign) => {
    expect(isOrigin(sign)).toBe(false);
  });
});
