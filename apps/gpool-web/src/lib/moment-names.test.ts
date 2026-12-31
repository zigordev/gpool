import { describe, expect, it } from 'vitest';
import { testLocale, testTimeZone } from '../../test/locale.ts';
import { textsIn } from '../../test/texts.ts';
import { momentNames } from './moment-names.ts';

const asOf = '2028-06-14T16:00:00.000Z';

describe('the name of a moment', () => {
  it('is a word for the days around today and the date for the others, with the time', async () => {
    const t = textsIn('en');
    const nameOf = await momentNames(asOf);

    expect(nameOf('2028-06-13T19:00:00.000Z')).toEqual({
      near: 'yesterday',
      day: 'Tuesday, June 13',
      time: '19:00',
      title: t('days.yesterday'),
    });
    expect(nameOf('2028-06-14T19:00:00.000Z').title).toBe(t('days.today'));
    expect(nameOf('2028-06-15T19:00:00.000Z').title).toBe(t('days.tomorrow'));
    expect(nameOf('2028-06-17T16:05:00.000Z')).toEqual({
      near: 'other',
      day: 'Saturday, June 17',
      time: '16:05',
      title: 'Saturday, June 17',
    });
    expect(nameOf('2029-01-02T19:00:00.000Z').title).toBe('Tuesday, January 2, 2029');
  });

  it('starts with a capital letter as a title only, in the language and time zone of the person', async () => {
    testLocale.current = 'es';
    testTimeZone.current = 'Asia/Tokyo';
    const nameOf = await momentNames(asOf);

    expect(nameOf('2028-06-14T14:00:00.000Z').title).toBe(textsIn('es')('days.yesterday'));
    expect(nameOf('2028-06-16T16:00:00.000Z')).toEqual({
      near: 'other',
      day: 'sábado, 17 de junio',
      time: '01:00',
      title: 'Sábado, 17 de junio',
    });
  });
});
