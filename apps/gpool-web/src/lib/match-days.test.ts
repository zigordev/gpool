import { describe, expect, it } from 'vitest';
import { dayOf, matchDays } from './match-days.ts';

const asOf = '2028-06-14T16:00:00.000Z';

describe('the day of a match', () => {
  const nameIn = (timeZone: string, moment: string, now = asOf) => {
    const { near, thisYear } = dayOf(moment, { asOf: now, timeZone });
    return near ?? (thisYear ? 'a day of this year' : 'a day of another year');
  };

  it.each([
    ['2028-06-12T21:59:00.000Z', 'a day of this year'],
    ['2028-06-12T22:00:00.000Z', 'yesterday'],
    ['2028-06-13T21:59:00.000Z', 'yesterday'],
    ['2028-06-13T22:00:00.000Z', 'today'],
    ['2028-06-14T21:59:00.000Z', 'today'],
    ['2028-06-14T22:00:00.000Z', 'tomorrow'],
    ['2028-06-15T21:59:00.000Z', 'tomorrow'],
    ['2028-06-15T22:00:00.000Z', 'a day of this year'],
    ['2029-06-14T16:00:00.000Z', 'a day of another year'],
    ['2027-06-14T16:00:00.000Z', 'a day of another year'],
  ])('at %s is %s in Madrid', (moment, name) => {
    expect(nameIn('Europe/Madrid', moment)).toBe(name);
  });

  it('is the one of the time zone of the person', () => {
    const midnight = '2028-06-14T22:00:00.000Z';

    expect(nameIn('America/Bogota', midnight)).toBe('today');
    expect(nameIn('Asia/Tokyo', midnight)).toBe('today');
    expect(nameIn('Asia/Tokyo', '2028-06-14T14:59:00.000Z')).toBe('yesterday');
  });

  it('keeps its name across the end of a year, and in the night when the clocks change', () => {
    const lastDay = '2028-12-31T12:00:00.000Z';
    expect(nameIn('UTC', '2029-01-01T12:00:00.000Z', lastDay)).toBe('tomorrow');
    expect(nameIn('UTC', '2029-01-02T12:00:00.000Z', lastDay)).toBe('a day of another year');

    const longNight = '2028-10-28T22:30:00.000Z';
    expect(nameIn('Europe/Madrid', '2028-10-29T22:30:00.000Z', longNight)).toBe('today');
    expect(nameIn('Europe/Madrid', '2028-10-29T23:30:00.000Z', longNight)).toBe('tomorrow');
  });
});

describe('the days of a round', () => {
  it('hold the matches in their order, by the time zone of the person', () => {
    const [first, second, third, last] = [
      { kickOff: '2028-06-14T19:00:00.000Z' },
      { kickOff: '2028-06-14T21:59:00.000Z' },
      { kickOff: '2028-06-14T22:00:00.000Z' },
      { kickOff: '2028-06-17T16:00:00.000Z' },
    ] as const;
    const matches = [first, second, third, last];

    expect(matchDays(matches, 'Europe/Madrid')).toEqual([[first, second], [third], [last]]);
    expect(matchDays(matches, 'America/Bogota')).toEqual([[first, second, third], [last]]);
    expect(matchDays([], 'UTC')).toEqual([]);
  });
});
