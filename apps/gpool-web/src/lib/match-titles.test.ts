import { describe, expect, it } from 'vitest';
import { portugal, spain } from '../../test/seasons.ts';
import { originsOfTeams, titleOfMatch } from './match-titles.ts';

const open = {
  one: 'to be decided',
  both: 'Teams to be decided',
  from: ({ from, of }: { readonly from: string; readonly of: string }) => `${from} of ${of}`,
};
const nobody = { homeTeam: null, awayTeam: null, homeOrigin: null, awayOrigin: null };

describe('the title of a match', () => {
  it('names both teams, in the language of the page', () => {
    const meeting = {
      homeTeam: spain,
      awayTeam: portugal,
      homeOrigin: '1A',
      awayOrigin: '3DEF',
    };

    expect(titleOfMatch(meeting, 'en', open)).toBe('Spain – Portugal');
    expect(titleOfMatch(meeting, 'es', open)).toBe('España – Portugal');
  });

  it('says it when a team is not known yet, and once when neither is', () => {
    expect(titleOfMatch({ ...nobody, awayTeam: spain }, 'en', open)).toBe('to be decided – Spain');
    expect(titleOfMatch(nobody, 'en', open)).toBe('Teams to be decided');
  });

  it('says where a team comes from while nobody knows which one it is', () => {
    const places = { ...nobody, homeOrigin: '1A', awayOrigin: 'W37' };

    expect(titleOfMatch(places, 'en', open)).toBe('first of A – winner of 37');
    expect(titleOfMatch({ ...places, homeTeam: spain }, 'en', open)).toBe('Spain – winner of 37');
    expect(titleOfMatch({ ...places, awayOrigin: null }, 'en', open)).toBe(
      'first of A – to be decided'
    );
  });
});

describe('where the teams of a match came from', () => {
  const played = { ...nobody, homeTeam: spain, homeOrigin: '1A', awayOrigin: '3DEF' };

  it('is short, stays on one line, and is only there when a title no longer says all of it', () => {
    const short = '1A\u00a0–\u00a03D/E/F';

    expect(originsOfTeams({ ...played, awayTeam: portugal })).toBe(short);
    expect(originsOfTeams(played)).toBe(short);
    expect(originsOfTeams({ ...played, homeTeam: null })).toBeNull();
    expect(originsOfTeams({ ...played, homeOrigin: null })).toBeNull();
    expect(originsOfTeams({ ...played, awayOrigin: null })).toBeNull();
  });
});
