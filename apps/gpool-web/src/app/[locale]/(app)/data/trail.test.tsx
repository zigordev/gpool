import { describe, expect, it } from 'vitest';
import { testLocale } from '../../../../../test/locale.ts';
import { linksIn, markupOf, titleIn } from '../../../../../test/markup.tsx';
import { euro, matchday, opener, spain } from '../../../../../test/seasons.ts';
import { tabTitle, textsIn } from '../../../../../test/texts.ts';
import { matchPath, roundPath, teamPath } from '../../../../lib/seasons.ts';
import { trail } from './trail.tsx';

describe("the trail of a keeper's page", () => {
  it('leads back step by step, and the tab names the same steps from the page up', async () => {
    const t = textsIn('en');
    const match = { id: opener.id, title: 'Spain – Portugal' };

    const html = markupOf(
      await trail({ season: euro, round: matchday, match, current: t('matchForm.title') })
    );

    expect(linksIn(html)).toEqual([
      '/data',
      `/data/${euro.id}`,
      roundPath(euro.id, matchday.id),
      matchPath(euro.id, opener.id),
    ]);
    expect(titleIn(html)).toBe(
      tabTitle(
        'en',
        t('matchForm.title'),
        match.title,
        t('rounds.matchday', { number: 1 }),
        'European Championship 2028'
      )
    );
  });

  it('names a team and a competition in the language of the page', async () => {
    testLocale.current = 'es';

    const html = markupOf(await trail({ season: euro, team: spain, current: 'Pedri' }));

    expect(linksIn(html)).toEqual([
      '/es/data',
      `/es/data/${euro.id}`,
      `/es${teamPath(euro.id, spain.id)}`,
    ]);
    expect(titleIn(html)).toBe(tabTitle('es', 'Pedri', 'España', 'Eurocopa 2028'));
  });

  it('is short on the page of a competition, whose tab says nothing twice', async () => {
    const html = markupOf(await trail({ current: 'European Championship 2028' }));

    expect(linksIn(html)).toEqual(['/data']);
    expect(titleIn(html)).toBe(tabTitle('en', 'European Championship 2028'));
  });
});
