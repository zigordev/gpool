import { countPicks } from 'gpool-bracket';
import { describe, expect, it } from 'vitest';
import {
  asListed,
  bracketWith,
  cupBracket,
  emptyBracket,
  type GroupName,
  groupId,
  halfBracket,
  matchId,
  teamId,
  wholeBracket,
} from '../../test/brackets.ts';
import type { Entry } from './autosave.ts';
import {
  type BracketEntries,
  type BracketTree,
  championIn,
  comesFromGroups,
  fatesIn,
  firstUnfinished,
  hasOpenSides,
  isReady,
  matchesIn,
  missingPlaces,
  missingWildCards,
  missingWinners,
  orderAfter,
  type RoundStep,
  roundStepsOf,
  shownBracket,
  stateOfAll,
  type TreeGroup,
  type TreeMatch,
  teamsOf,
  tournamentOf,
} from './brackets.ts';
import type { SavedGroupPick, SavedWinnerPick } from './pools.ts';

type GroupEntry = Entry<{ teamIds: (string | null)[]; wildCard: boolean }, SavedGroupPick>;
type WinnerEntry = Entry<string, SavedWinnerPick>;

const { tree } = emptyBracket;
const later = '2028-06-08T16:00:01.000Z';
const earlier = '2028-06-07T17:59:59.000Z';

const ids = (names: readonly (string | null)[]) =>
  names.map((name) => (name === null ? null : teamId(name)));

function entriesWith({
  groups = [],
  winners = [],
}: {
  readonly groups?: readonly (readonly [string, GroupEntry])[];
  readonly winners?: readonly (readonly [string, WinnerEntry])[];
}): BracketEntries {
  return { groups: new Map(groups), winners: new Map(winners) };
}

function groupOf(name: GroupName): TreeGroup {
  const group = tree.groups.find(({ id }) => id === groupId(name));
  if (group === undefined) {
    throw new Error(`there is no group ${name}`);
  }
  return group;
}

function numbersIn(matches: readonly (TreeMatch | null)[]): (number | null | undefined)[] {
  return matches.map((match) => match?.number);
}

function drawnWith(changes: Readonly<Record<number, Partial<TreeMatch>>>): BracketTree {
  return {
    ...tree,
    rounds: tree.rounds.map((round) => ({
      ...round,
      matches: round.matches.map((match) => ({ ...match, ...changes[match.number ?? 0] })),
    })),
  };
}

const cup = cupBracket.tree;

describe('a bracket that is ready', () => {
  it('has a tree', () => {
    expect(isReady(emptyBracket)).toBe(true);
    expect(isReady({ ...emptyBracket, tree: null, open: false })).toBe(false);
  });

  it('hands over its groups, and its matches in the order of the rounds', () => {
    const tournament = tournamentOf(tree);

    expect(tournament.groups[1]).toEqual({
      id: groupId('B'),
      name: 'B',
      teamIds: ids(['Germany', 'Croatia', 'Poland', 'Albania']),
    });
    expect(tournament.matches.map(({ number }) => number)).toEqual(
      Array.from({ length: 16 }, (_, at) => 37 + at)
    );
    expect(tournament.matches[2]).toEqual({
      id: matchId(39),
      number: 39,
      homeOrigin: '1B',
      awayOrigin: '3ADEF',
      homeTeamId: null,
      awayTeamId: null,
    });
    expect(tournamentOf(cup).matches[0]).toMatchObject({
      homeTeamId: teamId('Spain'),
      awayTeamId: teamId('Germany'),
    });
  });

  it('knows its teams, from the groups or from the first matches', () => {
    expect(teamsOf(tree).map(({ names }) => names.en)).toEqual(Object.values(asListed).flat());
    expect(teamsOf(cup).map(({ names }) => names.es)).toEqual([
      'España',
      'Alemania',
      'Dinamarca',
      'Croacia',
      'Escocia',
      'Polonia',
      'Hungría',
      'Albania',
    ]);
  });
});

describe('the bracket on show', () => {
  it('holds what is saved, and says so for every part', () => {
    const shown = shownBracket(halfBracket);

    expect(shown.orders.get(groupId('A'))).toEqual(ids(asListed.A));
    expect(shown.ties.get(matchId(45))).toEqual({
      home: teamId('Germany'),
      away: teamId('Spain'),
      winner: teamId('Spain'),
    });
    expect(shown.states.get(groupId('A'))).toBe('saved');
    expect(shown.states.get(matchId(45))).toBe('saved');
    expect(shown.states.get(matchId(38))).toBe('none');
    expect(stateOfAll(shown)).toBe('saved');
    expect(stateOfAll(shownBracket(emptyBracket))).toBe('none');
  });

  it('puts what the person entered since then before it', () => {
    const order = { teamIds: ids(['Hungary', null, null, null]), wildCard: true };
    const entries = entriesWith({
      groups: [[groupId('A'), { value: order, state: 'saving', answer: undefined }]],
      winners: [
        [matchId(38), { value: teamId('Croatia'), state: 'unsaved', answer: undefined }],
        [
          matchId(43),
          {
            value: teamId('Belgium'),
            state: 'saved',
            answer: { matchId: matchId(43), teamId: teamId('Belgium'), updatedAt: later },
          },
        ],
      ],
    });

    const shown = shownBracket(halfBracket, entries);

    expect(shown.orders.get(groupId('A'))).toEqual(order.teamIds);
    expect(shown.wildCards?.groupIds).toEqual(ids4('A', 'C', 'D', 'F'));
    expect(shown.ties.get(matchId(37))).toMatchObject({ home: teamId('Hungary'), winner: null });
    expect(shown.ties.get(matchId(38))).toMatchObject({ home: null, winner: teamId('Croatia') });
    expect(shown.ties.get(matchId(43))?.winner).toBe(teamId('Belgium'));
    expect(shown.states.get(groupId('A'))).toBe('saving');
    expect(shown.states.get(matchId(38))).toBe('unsaved');
    expect(shown.states.get(matchId(43))).toBe('saved');
    expect(stateOfAll(shown)).toBe('unsaved');
  });

  it('goes by the page once the page is newer than what was entered', () => {
    const answer = { matchId: matchId(43), teamId: teamId('Belgium'), updatedAt: earlier };
    const entry: WinnerEntry = { value: teamId('Belgium'), state: 'saved', answer };

    const shown = shownBracket(halfBracket, entriesWith({ winners: [[matchId(43), entry]] }));

    expect(shown.ties.get(matchId(43))?.winner).toBe(teamId('France'));
  });

  it('tells what is not saved yet before what is on its way', () => {
    const states = (...all: ('none' | 'saved' | 'saving' | 'unsaved')[]) => ({
      states: new Map(all.map((state, at) => [`${at}`, state])),
    });
    expect(stateOfAll(states('none', 'saved'))).toBe('saved');
    expect(stateOfAll(states('saved', 'saving', 'none'))).toBe('saving');
    expect(stateOfAll(states('saving', 'unsaved', 'saved'))).toBe('unsaved');
    expect(stateOfAll(states())).toBe('none');
  });
});

function ids4(...names: GroupName[]): string[] {
  return names.map(groupId);
}

describe('tapping the teams of a group', () => {
  const group = groupOf('A');
  const [spain, denmark, scotland, hungary] = asListed.A as [string, string, string, string];

  function tapped(order: readonly (string | null)[], team: string) {
    return orderAfter(ids(order), teamId(team), group);
  }

  it('gives them the places one after the other, and the last one its place by itself', () => {
    const nobody = [null, null, null, null];
    expect(tapped(nobody, denmark)).toEqual(ids([denmark, null, null, null]));
    expect(tapped([denmark, null, null, null], hungary)).toEqual(
      ids([denmark, hungary, null, null])
    );
    expect(tapped([denmark, hungary, null, null], spain)).toEqual(
      ids([denmark, hungary, spain, scotland])
    );
  });

  it('frees the place of a team that has one, and gives that place to the next', () => {
    const whole = [spain, denmark, scotland, hungary];
    expect(tapped(whole, denmark)).toEqual(ids([spain, null, scotland, hungary]));
    expect(tapped([spain, null, scotland, null], hungary)).toEqual(
      ids([spain, hungary, scotland, denmark])
    );
    expect(tapped([null, null, scotland, hungary], denmark)).toEqual(
      ids([denmark, spain, scotland, hungary])
    );
  });
});

describe('where a place in a group leads', () => {
  it('is into the matches, there perhaps, or nowhere', () => {
    const fateOf = fatesIn(tree);
    expect([1, 2, 3, 4].map((place) => fateOf('A', place))).toEqual([
      'through',
      'through',
      'maybe',
      'out',
    ]);
    expect(fateOf('E', 3)).toBe('maybe');
  });

  it('follows the signs of the tournament, group by group', () => {
    const fateOf = fatesIn(drawnWith({ 37: { awayOrigin: '3E' }, 44: { awayOrigin: '4AB' } }));
    expect(fateOf('E', 3)).toBe('through');
    expect(fateOf('C', 2)).toBe('out');
    expect(fateOf('A', 4)).toBe('maybe');
    expect(fateOf('C', 4)).toBe('out');
  });
});

describe('the steps of the rounds', () => {
  const kindsOf = (steps: readonly RoundStep[]) => steps.map(({ round }) => round.kind);

  it('put the matches of a round in the order in which they meet later on', () => {
    const { steps, joined } = roundStepsOf(tree);

    expect(kindsOf(steps)).toEqual(['round_of_16', 'quarter_finals', 'semi_finals', 'final']);
    expect(steps.map(({ round }) => numbersIn(round.matches))).toEqual([
      [39, 37, 41, 42, 43, 44, 40, 38],
      [45, 46, 47, 48],
      [49, 50],
      [52],
    ]);
    expect(steps.map(({ cells }) => numbersIn(cells))).toEqual(
      steps.map(({ round }) => numbersIn(round.matches))
    );
    expect(joined).toBe(true);
  });

  it('take the match for the third place to the final', () => {
    const { steps } = roundStepsOf(tree);

    expect(steps.map(({ third }) => third?.kind)).toEqual([
      undefined,
      undefined,
      undefined,
      'third_place',
    ]);
    expect(steps.map(({ final }) => final?.number)).toEqual([undefined, undefined, undefined, 52]);
    expect(steps.map((step) => matchesIn(step).length)).toEqual([8, 4, 2, 2]);

    const without = roundStepsOf({ rounds: tree.rounds.filter(({ position }) => position !== 4) });
    expect(without.steps.at(-1)?.third).toBeUndefined();
    expect(matchesIn(without.steps.at(-1) as RoundStep).map(({ number }) => number)).toEqual([52]);
  });

  it('leave a gap where a team comes from no match before', () => {
    const rounds = drawnWith({ 47: { homeOrigin: '1D' } }).rounds.map((round) => ({
      ...round,
      matches: round.matches.filter(({ number }) => number !== 43),
    }));

    const { steps, joined } = roundStepsOf({ rounds });

    expect(numbersIn(steps[0]?.cells ?? [])).toEqual([39, 37, 41, 42, undefined, 44, 40, 38]);
    expect(numbersIn(steps[0]?.round.matches ?? [])).toEqual([39, 37, 41, 42, 44, 40, 38]);
    expect(joined).toBe(true);
  });

  it('keep the order of the list when the matches do not lead to one final', () => {
    const { steps, joined } = roundStepsOf(drawnWith({ 48: { awayOrigin: '2A' } }));
    expect(numbersIn(steps[0]?.cells ?? [])).toEqual([37, 38, 39, 40, 41, 42, 43, 44]);
    expect(joined).toBe(false);

    const semiFinals = roundStepsOf({ rounds: tree.rounds.slice(2, 3) });
    expect(semiFinals.steps[0]).toMatchObject({ final: undefined, third: undefined });
    expect(roundStepsOf({ rounds: [] })).toEqual({ steps: [], joined: true });
  });
});

describe('what is missing', () => {
  const half = shownBracket(halfBracket);
  const whole = shownBracket(wholeBracket);
  const [sixteen, quarters, semis, last] = roundStepsOf(tree).steps.map(matchesIn) as [
    TreeMatch[],
    TreeMatch[],
    TreeMatch[],
    TreeMatch[],
  ];

  it('is counted for the groups, the best thirds and each round', () => {
    const empty = shownBracket(emptyBracket);
    expect([missingPlaces(empty), missingWildCards(empty)]).toEqual([18, 4]);
    expect(missingPlaces(shownBracket(bracketWith({ orders: { A: asListed.A } })))).toBe(15);
    expect(
      [['A'], ['A', 'B', 'C', 'D'], ['A', 'B', 'C', 'D', 'E']].map((best) =>
        missingWildCards(shownBracket(bracketWith({ best: best as GroupName[] })))
      )
    ).toEqual([3, 0, 1]);
    expect(missingWildCards(shownBracket({ ...emptyBracket, tree: cup }))).toBe(0);

    expect([sixteen, quarters, semis, last].map((round) => missingWinners(round, half))).toEqual([
      1, 1, 1, 2,
    ]);
    expect([sixteen, quarters, semis, last].map((round) => missingWinners(round, whole))).toEqual([
      0, 0, 0, 0,
    ]);
    expect(countPicks(half)).toEqual({ needed: 38, missing: 5 });
  });

  it('keeps sides open in the rounds after it', () => {
    expect([sixteen, quarters, semis, last].map((round) => hasOpenSides(round, half))).toEqual([
      false,
      true,
      true,
      true,
    ]);
    expect(hasOpenSides(last, whole)).toBe(false);
  });

  it('is first in one step, the groups with the best thirds before the rounds', () => {
    const unfinished = (picks: Parameters<typeof bracketWith>[0]) => {
      const bracket = bracketWith(picks);
      return firstUnfinished(bracket.tree, shownBracket(bracket));
    };
    const best: GroupName[] = ['A', 'C', 'D', 'F'];
    expect(unfinished({ best })).toBe(1);
    expect(unfinished({ orders: asListed })).toBe(1);
    expect(unfinished({ orders: asListed, best })).toBe(2);
    expect(firstUnfinished(halfBracket.tree, half)).toBe(2);
    expect(firstUnfinished(wholeBracket.tree, whole)).toBe(1);

    const cupBracket = shownBracket({ ...emptyBracket, tree: cup });
    expect(firstUnfinished(cup, cupBracket)).toBe(1);
  });
});

describe('the words that a round needs', () => {
  it('depend on whether its teams come from the groups', () => {
    const [sixteen, quarters] = roundStepsOf(tree).steps.map(matchesIn);
    expect(comesFromGroups(sixteen ?? [])).toBe(true);
    expect(comesFromGroups(quarters ?? [])).toBe(false);
    expect(comesFromGroups(cup.rounds[0]?.matches ?? [])).toBe(false);
  });
});

describe('the champion', () => {
  it('is the winner of the final, once there is one', () => {
    expect(championIn(wholeBracket.tree, shownBracket(wholeBracket))?.names.es).toBe('España');
    expect(championIn(halfBracket.tree, shownBracket(halfBracket))).toBeUndefined();
    expect(championIn({ ...tree, rounds: [] }, shownBracket(emptyBracket))).toBeUndefined();
  });
});
