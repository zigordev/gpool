import { describe, expect, it } from 'vitest';
import { type OpenGroup, readTeams, type SeasonSoFar } from './reading.ts';

const a: OpenGroup = { id: 'group-a', name: 'A', teamCount: 4, knownTeams: 0 };
const b: OpenGroup = { id: 'group-b', name: 'B', teamCount: 4, knownTeams: 0 };
const tournament: SeasonSoFar = { groups: [a, b], teams: [] };

function placed(text: string, season: SeasonSoFar = tournament): string[] {
  return readTeams(text, season).teams.map(({ groupId, names }) => `${groupId} ${names.en}`);
}

function problems(text: string, season: SeasonSoFar = tournament): string[] {
  return readTeams(text, season).problems.map(({ line, text, code }) => `${line} ${code} ${text}`);
}

const inBoth = ['group-a Spain', 'group-a Croatia', 'group-b Italy', 'group-b Albania'];

describe('reading a list of teams', () => {
  it.each([
    ['one team per line, below the letter of its group', 'A\nSpain\nCroatia\n\nB\nItaly\nAlbania'],
    ['one group per line, with commas', 'A: Spain, Croatia\nB: Italy, Albania'],
    ['the word group, in English', 'Group A\nSpain\nCroatia\nGroup B:\nItaly\nAlbania'],
    [
      'the word group, in Spanish, with Spanish names',
      'Grupo A: España, Croacia\ngrupo b Italia, Albania',
    ],
    [
      'a numbered list from Windows',
      'a\r\n1. Spain\r\n2) Croatia\r\nb\r\n- Italy\r\n• Albania\r\n',
    ],
    ['a list from a chat, with flags', 'A:\n🇪🇸 España\n🇭🇷 Croacia\nB:\n🇮🇹 Italia\n🇦🇱 Albania'],
  ])('takes %s', (_, text) => {
    expect(placed(text)).toEqual(inBoth);
    expect(problems(text)).toEqual([]);
  });

  it('gives each team its name in both languages, and says when it is no country', () => {
    expect(readTeams('A: Alemania, Play-off winner 1', tournament).teams).toEqual([
      { groupId: 'group-a', names: { en: 'Germany', es: 'Alemania' }, country: true },
      {
        groupId: 'group-a',
        names: { en: 'Play-off winner 1', es: 'Play-off winner 1' },
        country: false,
      },
    ]);
  });

  it('says once that the teams come before any group, and goes on at the next group', () => {
    const text = 'Spain\nCroatia\nB: Italy';

    expect(problems(text)).toEqual(['1 group_missing Spain']);
    expect(placed(text)).toEqual(['group-b Italy']);
  });

  it('names a group that the season lacks, and leaves its teams out', () => {
    const text = 'C: Spain\nCroatia\nA: Italy';

    expect(problems(text)).toEqual(['1 group_unknown C']);
    expect(placed(text)).toEqual(['group-a Italy']);
  });

  it('names a team that is there twice, in the list or in the season, in either language', () => {
    const season = { groups: [a, b], teams: [{ en: 'Portugal', es: 'Portugal' }] };

    expect(problems('A: Spain, España, Portugal\nB: spain', season)).toEqual([
      '1 team_twice España',
      '1 team_twice Portugal',
      '2 team_twice spain',
    ]);
    expect(placed('A: Spain, España', season)).toEqual(['group-a Spain']);
  });

  it('says the same thing about a line once, however often the line repeats it', () => {
    expect(problems('A: Spain, Spain, Spain, Croatia, Croatia')).toEqual([
      '1 team_twice Spain',
      '1 team_twice Croatia',
    ]);
  });

  it('names the team that no longer fits its group, and counts those already there', () => {
    const season = { groups: [{ ...a, knownTeams: 3 }, b], teams: [] };

    expect(problems('A: Spain, Croatia', season)).toEqual(['1 group_full Croatia']);
    expect(placed('A: Spain, Croatia', season)).toEqual(['group-a Spain']);
  });

  it('names a line that is too long to be a name, and quotes only its start', () => {
    const [problem] = readTeams(`A\n${'x'.repeat(200)}`, tournament).problems;

    expect(problem).toEqual({ line: 2, text: 'x'.repeat(80), code: 'name_too_long' });
  });

  it('puts every team of a league in its one table, and reads no letter as a group', () => {
    const league = {
      groups: [{ id: 'table', name: null, teamCount: 20, knownTeams: 0 }],
      teams: [],
    };

    expect(placed('Athletic Club\nA Coruña\nB', league)).toEqual([
      'table Athletic Club',
      'table A Coruña',
      'table B',
    ]);
  });

  it('puts the teams of a season without a table in no group', () => {
    expect(readTeams('Real Unión', { groups: [], teams: [] }).teams).toEqual([
      { groupId: null, names: { en: 'Real Unión', es: 'Real Unión' }, country: false },
    ]);
  });
});
