import { describe, expect, it } from 'vitest';
import { momentOf, wallClockOf } from './kick-offs.ts';

describe('the clock on the wall', () => {
  it.each([
    ['2028-06-14T19:00:00.000Z', 'Europe/Madrid', '2028-06-14T21:00'],
    ['2028-12-14T19:00:00.000Z', 'Europe/Madrid', '2028-12-14T20:00'],
    ['2028-06-14T22:30:00.000Z', 'Asia/Kolkata', '2028-06-15T04:00'],
    ['2028-01-01T02:00:00.000Z', 'America/Bogota', '2027-12-31T21:00'],
    ['2028-06-14T19:00:00.000Z', 'UTC', '2028-06-14T19:00'],
  ])('turns %s in %s into %s, and back into the same moment', (moment, timeZone, wallClock) => {
    expect(wallClockOf(moment, timeZone)).toBe(wallClock);
    expect(momentOf(wallClock, timeZone)).toBe(moment);
  });

  it('takes the hours right before and after the clocks change', () => {
    for (const moment of ['2028-03-26T00:30:00.000Z', '2028-03-26T01:30:00.000Z']) {
      expect(momentOf(wallClockOf(moment, 'Europe/Madrid'), 'Europe/Madrid')).toBe(moment);
    }
    expect(wallClockOf(momentOf('2028-10-29T02:30', 'Europe/Madrid'), 'Europe/Madrid')).toBe(
      '2028-10-29T02:30'
    );
  });
});
