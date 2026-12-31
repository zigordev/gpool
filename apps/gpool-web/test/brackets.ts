import type { ReadyBracket, TreeMatch, TreeRound } from '../src/lib/brackets.ts';

type Names = readonly [en: string, es: string];

const nations = {
  A: [
    ['Spain', 'España'],
    ['Denmark', 'Dinamarca'],
    ['Scotland', 'Escocia'],
    ['Hungary', 'Hungría'],
  ],
  B: [
    ['Germany', 'Alemania'],
    ['Croatia', 'Croacia'],
    ['Poland', 'Polonia'],
    ['Albania', 'Albania'],
  ],
  C: [
    ['Portugal', 'Portugal'],
    ['Italy', 'Italia'],
    ['Norway', 'Noruega'],
    ['Slovakia', 'Eslovaquia'],
  ],
  D: [
    ['France', 'Francia'],
    ['Switzerland', 'Suiza'],
    ['Wales', 'Gales'],
    ['Romania', 'Rumanía'],
  ],
  E: [
    ['England', 'Inglaterra'],
    ['Austria', 'Austria'],
    ['Serbia', 'Serbia'],
    ['Ukraine', 'Ucrania'],
  ],
  F: [
    ['Netherlands', 'Países Bajos'],
    ['Belgium', 'Bélgica'],
    ['Türkiye', 'Turquía'],
    ['Bosnia and Herzegovina', 'Bosnia y Herzegovina'],
  ],
} as const satisfies Readonly<Record<string, readonly Names[]>>;

export type GroupName = keyof typeof nations;

const groupNames = Object.keys(nations) as GroupName[];
const saved = { updatedAt: '2028-06-07T18:00:00.000Z' };

function id(last: string): string {
  return `01938c2e-0000-7000-8000-00000000${last}`;
}

const teams = groupNames.flatMap((name, group) =>
  nations[name].map(([en, es], at) => ({
    id: id(`b1${group}${at}`),
    groupId: id(`b20${group}`),
    names: { en, es },
  }))
);

export const groupId = (name: GroupName): string => id(`b20${groupNames.indexOf(name)}`);
export const matchId = (number: number): string => id(`b3${number}`);

export function teamId(name: string): string {
  const team = teams.find(({ names }) => names.en === name);
  if (team === undefined) {
    throw new Error(`no team is called ${name}`);
  }
  return team.id;
}

function matchOf(number: number, homeOrigin: string, awayOrigin: string, day: string): TreeMatch {
  return {
    id: matchId(number),
    number,
    kickOff: `2028-${day}T19:00:00.000Z`,
    homeTeam: null,
    awayTeam: null,
    homeOrigin,
    awayOrigin,
    pick: null,
  };
}

function roundOf(position: number, kind: TreeRound['kind'], matches: TreeMatch[]): TreeRound {
  return { id: id(`b40${position}`), kind, position, matches };
}

export const emptyBracket: ReadyBracket = {
  asOf: '2028-06-08T16:00:00.000Z',
  locksAt: '2028-06-09T16:00:00.000Z',
  open: true,
  tree: {
    groups: groupNames.map((name) => ({
      id: groupId(name),
      name,
      teams: teams.filter((team) => team.groupId === groupId(name)),
      pick: null,
    })),
    rounds: [
      roundOf(1, 'round_of_16', [
        matchOf(37, '1A', '2C', '06-24'),
        matchOf(38, '2A', '2B', '06-24'),
        matchOf(39, '1B', '3ADEF', '06-25'),
        matchOf(40, '1C', '3DEF', '06-25'),
        matchOf(41, '1F', '3ABC', '06-26'),
        matchOf(42, '2D', '2E', '06-26'),
        matchOf(43, '1D', '2F', '06-27'),
        matchOf(44, '1E', '3ABCD', '06-27'),
      ]),
      roundOf(2, 'quarter_finals', [
        matchOf(45, 'W39', 'W37', '06-30'),
        matchOf(46, 'W41', 'W42', '06-30'),
        matchOf(47, 'W43', 'W44', '07-01'),
        matchOf(48, 'W40', 'W38', '07-01'),
      ]),
      roundOf(3, 'semi_finals', [
        matchOf(49, 'W45', 'W46', '07-04'),
        matchOf(50, 'W47', 'W48', '07-05'),
      ]),
      roundOf(4, 'third_place', [matchOf(51, 'L49', 'L50', '07-08')]),
      roundOf(5, 'final', [matchOf(52, 'W49', 'W50', '07-09')]),
    ],
  },
};

export interface OwnPicks {
  readonly orders?: Readonly<Partial<Record<GroupName, readonly (string | null)[]>>>;
  readonly best?: readonly GroupName[];
  readonly winners?: Readonly<Record<number, string>>;
}

export const asListed = Object.fromEntries(
  groupNames.map((name) => [name, nations[name].map(([en]) => en)])
) as Record<GroupName, string[]>;

export function bracketWith({ orders = {}, best = [], winners = {} }: OwnPicks): ReadyBracket {
  const { groups, rounds } = emptyBracket.tree;
  return {
    ...emptyBracket,
    tree: {
      groups: groups.map((group) => {
        const name = group.name as GroupName;
        const order = orders[name];
        const wildCard = best.includes(name);
        const teamIds = (order ?? group.teams.map(() => null)).map((team) =>
          team === null ? null : teamId(team)
        );
        const isPicked = order !== undefined || wildCard;
        return { ...group, pick: isPicked ? { teamIds, wildCard, ...saved } : null };
      }),
      rounds: rounds.map((round) => ({
        ...round,
        matches: round.matches.map((match) => {
          const winner = winners[match.number ?? 0];
          return {
            ...match,
            pick: winner === undefined ? null : { teamId: teamId(winner), ...saved },
          };
        }),
      })),
    },
  };
}

const allThroughGroups: OwnPicks = { orders: asListed, best: ['A', 'C', 'D', 'F'] };

export const halfBracket = bracketWith({
  ...allThroughGroups,
  winners: {
    37: 'Spain',
    39: 'Germany',
    40: 'Portugal',
    41: 'Netherlands',
    42: 'Austria',
    43: 'France',
    44: 'England',
    45: 'Spain',
    46: 'Netherlands',
    47: 'France',
    49: 'Spain',
  },
});

export const wholeBracket = bracketWith({
  ...allThroughGroups,
  winners: {
    37: 'Spain',
    38: 'Croatia',
    39: 'Germany',
    40: 'Portugal',
    41: 'Netherlands',
    42: 'Austria',
    43: 'France',
    44: 'England',
    45: 'Spain',
    46: 'Netherlands',
    47: 'France',
    48: 'Portugal',
    49: 'Spain',
    50: 'Portugal',
    51: 'France',
    52: 'Spain',
  },
});

const [first, second] = emptyBracket.tree.groups;

export const cupBracket: ReadyBracket = {
  ...emptyBracket,
  tree: {
    groups: [],
    rounds: emptyBracket.tree.rounds.slice(1).map((round, at) => ({
      ...round,
      matches: round.matches.map((match, index) =>
        at > 0
          ? match
          : {
              ...match,
              homeOrigin: null,
              awayOrigin: null,
              homeTeam: first?.teams[index] ?? null,
              awayTeam: second?.teams[index] ?? null,
            }
      ),
    })),
  },
};

export function locked<Any extends Pick<ReadyBracket, 'asOf' | 'open'>>(bracket: Any): Any {
  return { ...bracket, asOf: '2028-06-14T16:00:00.000Z', open: false };
}
