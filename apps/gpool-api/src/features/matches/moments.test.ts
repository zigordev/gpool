import { describe, expect, it } from 'vitest';
import { momentsIn } from './moments.ts';

function days(text: string): string[] {
  return momentsIn(text).days.map(({ year, month, day }) => `${year ?? '?'}-${month}-${day}`);
}

function clocks(text: string): string[] {
  return momentsIn(text).clocks.map(
    ({ hour, minute, zone }) => `${hour}:${minute}${zone === undefined ? '' : ` ${zone}`}`
  );
}

describe('the days and times in a text', () => {
  it.each([
    '14 June 2028',
    '14 Jun 2028',
    'June 14, 2028',
    'Wednesday, 14th of June 2028',
    '14 de junio de 2028',
    'miércoles 14 de junio del 2028',
    '14-jun-2028',
    '2028-06-14',
    '2028/06/14',
    '14/06/2028',
    '14/6/28',
    '14.06.2028',
  ])('knows %s as a day', (text) => {
    expect(days(text)).toEqual(['2028-6-14']);
  });

  it.each([
    '14 June',
    'Jun 14',
    '14 de junio',
    '14/06',
    'Mié. 14 jun.',
    '14 June 21:00',
    'Croatia 2–2 Jun 14',
    'Croatia 2 - 2 June 14',
    'Croacia 3-0 mar 14 jun',
    '2 - 14 June',
  ])('knows %s as a day without its year', (text) => {
    expect(days(text)).toEqual(['?-6-14']);
  });

  it.each(['Cuartos de final', '1/8 de final', 'Match 14', '2–1', 'Aged 14', 'March'])(
    'finds no day in %s',
    (text) => {
      expect(days(text)).toEqual([]);
    }
  );

  it.each(['21:00 June 14', '21.00 June 14, 2028', '21h00 Jun 14', '21:00 14 June'])(
    'keeps the time and the day of %s apart',
    (text) => {
      expect(days(text).map((day) => day.replace('2028', '?'))).toEqual(['?-6-14']);
      expect(clocks(text)).toEqual(['21:0']);
    }
  );

  it.each([
    '21.00 mar 13 jun',
    'mar 13 jun 21h',
    'mar. 13 jun 21.00',
    'mar 13/6 21h',
    'Mar 2028-06-13 21h',
  ])('knows that the day of %s is a Tuesday, and no day of March', (text) => {
    expect(days(text).map((day) => day.replace('2028', '?'))).toEqual(['?-6-13']);
    expect(clocks(text)).toEqual(['21:0']);
  });

  it.each([
    ['21:00', '21:0'],
    ['21.00', '21:0'],
    ['21:00:00', '21:0'],
    ['9:00:00 PM', '21:0'],
    ['14/06/2028,21:00', '21:0'],
    ['21:45 h', '21:45'],
    ['21h', '21:0'],
    ['21h45', '21:45'],
    ['21 horas', '21:0'],
    ['9 pm', '21:0'],
    ['9:45 p.m.', '21:45'],
    ['12:00 p.m.', '12:0'],
    ['12:30 a.m.', '0:30'],
  ])('knows %s as a time', (text, clock) => {
    expect(clocks(text)).toEqual([clock]);
  });

  it.each(['2–1', '2-1 (4-3)', "45+2'", '67.640', '1.85', '25:00', '14', '4:3', '68,21:00'])(
    'finds no time in %s',
    (text) => {
      expect(clocks(text)).toEqual([]);
    }
  );

  it.each([
    ['12:00 UTC−4', '12:0 -04:00'],
    ['12:00 (UTC-4)', '12:0 -04:00'],
    ['21:30 GMT+5:30', '21:30 +05:30'],
    ['19:00 GMT', '19:0 +00:00'],
    ['21:00 CEST', '21:0 +02:00'],
    ['21:00 CEST (UTC+2)', '21:0 +02:00'],
    ['3:00 pm ET', '15:0 America/New_York'],
    ['12:00 p.m. PDT (UTC−7)', '12:0 -07:00'],
  ])('knows the time zone of %s', (text, clock) => {
    expect(clocks(text)).toEqual([clock]);
  });

  it('knows the time zone that a sentence gives for all of the times', () => {
    expect(momentsIn('All times are local, BRT (UTC−3).').zone).toBe('-03:00');
    expect(momentsIn('Horarios en hora peninsular (UTC+2)').zone).toBe('+02:00');
  });

  it('takes no zone from a sentence that names two', () => {
    expect(momentsIn('Times are IST (UTC+1) in Dublin and CEST (UTC+2) in Paris.').zone).toBe(
      undefined
    );
  });

  it('leaves the rest of the text as it was', () => {
    const { rest } = momentsIn('14 June 2028, 21:00 Spain – Croatia');

    expect(rest.replaceAll(/\s+/g, ' ')).toBe(' , Spain – Croatia');
  });
});
