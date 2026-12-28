import { keyOf, namesOf } from './names.ts';
import { type LineProblem, longestTeamName, type Names, type TeamsReading } from './schemas.ts';

export interface OpenGroup {
  readonly id: string;
  readonly name: string | null;
  readonly teamCount: number;
  readonly knownTeams: number;
}

export interface SeasonSoFar {
  readonly groups: readonly OpenGroup[];
  readonly teams: readonly Names[];
}

interface Line {
  readonly group: string | undefined;
  readonly names: readonly string[];
}

const marker = /^(?:[-•*]|\d+[.)])\s+/;
const groupStart = /^(?:(?:group|grupo)\s+([a-z])(?:\s*:|\s|$)|([a-z])\s*(?::|$))(.*)$/i;
const longestQuote = 80;

function lineOf(typed: string, hasGroups: boolean): Line {
  const text = typed.trim().replace(marker, '');
  const start = hasGroups ? groupStart.exec(text) : null;
  const names = start === null ? text : (start[3] ?? '');
  return {
    group: (start?.[1] ?? start?.[2])?.toUpperCase(),
    names: names
      .split(',')
      .map((name) => name.replaceAll(/\s+/g, ' ').trim())
      .filter((name) => name !== ''),
  };
}

export function readTeams(text: string, season: SeasonSoFar): TeamsReading {
  const teams: TeamsReading['teams'] = [];
  const problems: LineProblem[] = [];
  const known = new Set(season.teams.flatMap(({ en, es }) => [keyOf(en), keyOf(es)]));
  const places = new Map(
    season.groups.map((group) => [group.id, group.teamCount - group.knownTeams])
  );
  const hasGroups = season.groups.some((group) => group.name !== null);
  let groupId = hasGroups ? undefined : (season.groups[0]?.id ?? null);
  let lost = false;

  function add(name: string): LineProblem['code'] | undefined {
    if (groupId === undefined) {
      lost = true;
      return 'group_missing';
    }
    if (name.length > longestTeamName) {
      return 'name_too_long';
    }
    const { names, country } = namesOf(name);
    const keys = [keyOf(names.en), keyOf(names.es)];
    if (keys.some((key) => known.has(key))) {
      return 'team_twice';
    }
    if (groupId !== null) {
      const left = places.get(groupId) ?? 0;
      if (left < 1) {
        return 'group_full';
      }
      places.set(groupId, left - 1);
    }
    for (const key of keys) {
      known.add(key);
    }
    teams.push({ groupId, names, country });
    return undefined;
  }

  for (const [index, typed] of text.split('\n').entries()) {
    const { group, names } = lineOf(typed, hasGroups);
    const said = new Set<string>();
    const say = (code: LineProblem['code'], quote: string) => {
      const text = quote.slice(0, longestQuote);
      if (!said.has(`${code} ${text}`)) {
        said.add(`${code} ${text}`);
        problems.push({ line: index + 1, text, code });
      }
    };
    if (group !== undefined) {
      groupId = season.groups.find((candidate) => candidate.name === group)?.id;
      lost = groupId === undefined;
      if (lost) {
        say('group_unknown', group);
      }
    }
    for (const name of names) {
      const code = lost ? undefined : add(name);
      if (code !== undefined) {
        say(code, name);
      }
    }
  }
  return { teams, problems };
}
