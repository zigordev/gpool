import { describe, expect, it } from 'vitest';
import { portugal, spain } from '../../test/seasons.ts';
import { titleOfMatch } from './match-titles.ts';

const open = { one: 'to be decided', both: 'Teams to be decided' };

describe('the title of a match', () => {
  it('names both teams, in the language of the page', () => {
    const meeting = { homeTeam: spain, awayTeam: portugal };

    expect(titleOfMatch(meeting, 'en', open)).toBe('Spain – Portugal');
    expect(titleOfMatch(meeting, 'es', open)).toBe('España – Portugal');
  });

  it('says it when a team is not known yet, and once when neither is', () => {
    expect(titleOfMatch({ homeTeam: null, awayTeam: spain }, 'en', open)).toBe(
      'to be decided – Spain'
    );
    expect(titleOfMatch({ homeTeam: null, awayTeam: null }, 'en', open)).toBe(
      'Teams to be decided'
    );
  });
});
