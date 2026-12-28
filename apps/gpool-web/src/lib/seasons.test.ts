import { describe, expect, it } from 'vitest';
import { euro, league, portugal, spain } from '../../test/seasons.ts';
import { groupsOf, otherNameOf, sizeOf, titleOf } from './seasons.ts';

describe('a season', () => {
  it('is called by its competition, in the language of the page, and by its own name', () => {
    expect(titleOf(euro, 'en')).toBe('European Championship 2028');
    expect(titleOf(euro, 'es')).toBe('Eurocopa 2028');
  });

  it('has the groups that its teams start in, which are those of its first stage', () => {
    const twoTables = { stages: [...euro.stages, ...league.stages] };

    expect(groupsOf(twoTables).map((group) => group.name)).toEqual(['A', 'B', 'C', 'D']);
    expect(groupsOf(league).map((group) => group.name)).toEqual([null]);
    expect(groupsOf({ stages: euro.stages.slice(1) })).toEqual([]);
  });

  it('has one of the sizes that the form offers, or another one', () => {
    expect(sizeOf(48)).toBe('48');
    expect(sizeOf(20)).toBeUndefined();
  });
});

describe('the other name of a team', () => {
  it('is the one in the other language, when it differs', () => {
    expect(otherNameOf(spain.names, 'en')).toBe('España');
    expect(otherNameOf(spain.names, 'es')).toBe('Spain');
    expect(otherNameOf(portugal.names, 'es')).toBeUndefined();
  });
});
