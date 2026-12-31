import { keyOf, lineProblems } from '../pasted-list.ts';
import { countryCodeOf } from '../teams/names.ts';
import { calendarOf, type SeasonSoFar } from './calendar.ts';
import { fixturesIn } from './fixtures.ts';
import { originOf } from './origins.ts';
import type { FindTeam, SeasonTeam, Side } from './rows.ts';
import type { MatchesReading, MatchLineProblem } from './schemas.ts';

const notKnownYet = [
  /^(?:[1-4]\s?[a-l](?:\/?[a-l])*|[a-l][1-4]|(?:w|l|ru|g|p)\s?\d{1,3}|\?+)$/,
  /^(?:tb[acd]|to be (?:announced|confirmed|decided|determined)|por (?:confirmar|decidir|definir|determinar))$/,
  /^(?:winners?|runners?-up|losers?|(?:1st|2nd|3rd|first|second|third|best third)(?:[ -]placed?)?|ganador(?:es)?|vencedor|perdedor|primero|segundo|(?:mejor )?tercero|[1-3]\.?º)\b.*(?:\b[a-l]|\d)$/,
];
const oneOfTwo = /\s+(?:or|o|u)\s+|\//i;

function isNotKnownYet(name: string): boolean {
  const key = keyOf(name);
  const choices = name.split(oneOfTwo);
  return (
    originOf(name) !== undefined ||
    notKnownYet.some((pattern) => pattern.test(key)) ||
    (choices.length > 1 && choices.every((choice) => countryCodeOf(choice) !== undefined))
  );
}

function teamFinder(teams: readonly SeasonTeam[]): FindTeam {
  const known = new Map<string, SeasonTeam>();
  for (const team of teams) {
    for (const name of [team.names.en, team.names.es]) {
      known.set(keyOf(name), team).set(countryCodeOf(name) ?? keyOf(name), team);
    }
  }
  return (name) =>
    known.get(keyOf(name)) ??
    known.get(countryCodeOf(name) ?? '') ??
    (isNotKnownYet(name) ? null : undefined);
}

export function readMatches(text: string, timeZone: string, season: SeasonSoFar): MatchesReading {
  const { problems, say } = lineProblems<MatchLineProblem>();
  const said = new Set<string>();
  const find = teamFinder(season.teams);
  const { fixtures, strangers, gaps } = fixturesIn(text, timeZone, season.name, find);

  function sayStranger(line: number, { quote }: Side): void {
    if (!said.has(keyOf(quote))) {
      said.add(keyOf(quote));
      say(line, 'team_unknown', quote);
    }
  }

  for (const { line, side } of strangers.toSorted((one, other) => one.line - other.line)) {
    sayStranger(line, side);
  }
  const known = fixtures.filter(({ home, away }) => ![home.team, away.team].includes(undefined));
  const { matches, unchanged, refusals } = calendarOf(known, season);
  for (const { fixture, rule } of refusals) {
    if (rule === 'team_missing') {
      for (const side of [fixture.home, fixture.away].filter(({ team }) => team === null)) {
        sayStranger(fixture.line, side);
      }
    } else {
      say(fixture.line, rule, fixture.quote);
    }
  }
  const areAlone = matches.length === 0 && unchanged === 0 && problems.length === 0;
  for (const { line, code, quote } of areAlone ? gaps.slice(0, 1) : gaps) {
    say(line, code, quote);
  }
  return {
    matches: matches.map(({ id: matchId, kickOff, ...match }) => ({
      matchId,
      roundId: match.roundId,
      number: match.number,
      kickOff: new Date(kickOff).toISOString(),
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      homeOrigin: match.homeOrigin,
      awayOrigin: match.awayOrigin,
    })),
    unchanged,
    timeZoneUsed: known.some(({ isZoned }) => !isZoned),
    problems: problems.toSorted((one, other) => one.line - other.line),
  };
}
