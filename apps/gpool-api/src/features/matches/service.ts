import { conflict, type FieldError, invalidFields, notFound } from '@zigordev/api';
import { toResult } from '../results/service.ts';
import { toTeam } from '../teams/service.ts';
import type { SeasonSoFar } from './calendar.ts';
import { readMatches } from './reading.ts';
import { hoursUntilResult, type MatchesRepository, type MatchRow } from './repository.ts';
import { type BrokenRule, type PlannedMatch, ruleBrokenBy } from './rules.ts';
import type {
  Match,
  MatchChange,
  MatchDetail,
  MatchesReading,
  RoundDetail,
  SaveMatches,
} from './schemas.ts';

type PlaceInTree = Pick<PlannedMatch, 'number' | 'homeOrigin' | 'awayOrigin'>;

const untilResult = hoursUntilResult * 3_600_000;
const noPlace: PlaceInTree = { number: null, homeOrigin: null, awayOrigin: null };
const keptWithResult = ['roundId', 'homeTeamId', 'awayTeamId', 'kickOff'] as const;

const saying: Record<BrokenRule, string> = {
  team_missing: 'A match of this round needs both of its teams.',
  groups_differ: 'Two teams of different groups do not meet in this round.',
  teams_met: 'These two teams have met in their group already.',
  round_full: 'This round has all of its matches already.',
  team_busy: 'A team plays only once in a round.',
};

export function toMatch({ match, home, away, result }: MatchRow): Match {
  return {
    id: match.id,
    roundId: match.roundId,
    number: match.number,
    kickOff: match.kickOff.toISOString(),
    homeTeam: home === null ? null : toTeam(home),
    awayTeam: away === null ? null : toTeam(away),
    homeOrigin: match.homeOrigin,
    awayOrigin: match.awayOrigin,
    result: result === null ? null : toResult(result),
    resultMissing: result === null && match.kickOff.getTime() < Date.now() - untilResult,
  };
}

export function missingMatch(matchId: string): Error {
  return notFound('match.not_found', 'No match has this id.', { matchId });
}

function missingSeason(seasonId: string): Error {
  return notFound('season.not_found', 'No season has this id.', { seasonId });
}

function placeAfter(
  change: Pick<MatchChange, keyof PlaceInTree>,
  before: PlaceInTree = noPlace
): PlaceInTree {
  const {
    number = before.number,
    homeOrigin = before.homeOrigin,
    awayOrigin = before.awayOrigin,
  } = change;
  return { number, homeOrigin, awayOrigin };
}

function flawsOf(match: PlannedMatch, at: string, season: SeasonSoFar): FieldError[] {
  const teams = new Set<string | null>([null, ...season.teams.map(({ id }) => id)]);
  const matches = new Set<string | null>([null, ...season.matches.map(({ id }) => id)]);
  const { id, roundId, homeTeamId, awayTeamId } = match;
  const round = season.rounds.find((one) => one.id === roundId);
  const isTwice = homeTeamId !== null && homeTeamId === awayTeamId;
  const flaws = [
    [!matches.has(id), 'matchId', 'unknown_match', 'is no match of this season'],
    [round === undefined, 'roundId', 'unknown_round', 'is no round of this season'],
    [!teams.has(homeTeamId), 'homeTeamId', 'unknown_team', 'is no team of this season'],
    [!teams.has(awayTeamId), 'awayTeamId', 'unknown_team', 'is no team of this season'],
    [isTwice, 'awayTeamId', 'same_team', 'is the home team too'],
    ...(['number', 'homeOrigin', 'awayOrigin'] as const).map(
      (field) =>
        [
          round?.stage === 'table' && match[field] !== null,
          field,
          'not_in_knockout',
          'is kept for a knockout match only',
        ] as const
    ),
  ] as const;
  return flaws
    .filter(([isFlaw]) => isFlaw)
    .map(([, field, code, detail]) => ({ in: 'body', pointer: `${at}/${field}`, code, detail }));
}

function checked(
  planned: readonly PlannedMatch[],
  season: SeasonSoFar,
  pointerOf: (at: number) => string
): readonly PlannedMatch[] {
  const flaws = planned.flatMap((match, at) => flawsOf(match, pointerOf(at), season));
  if (flaws.length > 0) {
    throw invalidFields(flaws);
  }
  const changed = new Map(planned.map((match) => [match.id, match]));
  const played = season.matches.find((match) => {
    const after = changed.get(match.id) ?? match;
    return match.hasResult && keptWithResult.some((field) => after[field] !== match[field]);
  });
  if (played !== undefined) {
    throw conflict('match.has_result', 'This match has its result already.', {
      matchId: played.id,
    });
  }
  const all = [...season.matches.filter(({ id }) => !changed.has(id)), ...planned];
  for (const match of planned) {
    const others = all.filter((other) => other !== match);
    const rule = ruleBrokenBy(match, others, season);
    if (rule !== undefined) {
      throw conflict(`match.${rule}`, saying[rule], { roundId: match.roundId });
    }
  }
  return planned;
}

export function matchesService(repository: MatchesRepository) {
  async function placeOf(roundId: string): Promise<Omit<RoundDetail, 'matches'> | undefined> {
    const found = await repository.round(roundId);
    if (found === undefined) {
      return undefined;
    }
    const { round, stage } = found;
    const { id, kind, position, matchCount } = round;
    return { id, kind, position, matchCount, seasonId: stage.seasonId, stage: stage.kind };
  }

  async function get(matchId: string): Promise<MatchDetail> {
    const row = await repository.find(matchId);
    const place = row === undefined ? undefined : await placeOf(row.match.roundId);
    if (row === undefined || place === undefined) {
      throw missingMatch(matchId);
    }
    const { id, kind, position, seasonId, stage } = place;
    return {
      ...toMatch(row),
      seasonId,
      stage,
      round: { id, kind, position },
      pickCount: await repository.picksOf(matchId),
    };
  }

  return {
    get,
    async getRound(roundId: string): Promise<RoundDetail> {
      const place = await placeOf(roundId);
      if (place === undefined) {
        throw notFound('round.not_found', 'No round has this id.', { roundId });
      }
      return { ...place, matches: (await repository.matchesOf(roundId)).map(toMatch) };
    },
    async read(seasonId: string, text: string, timeZone: string): Promise<MatchesReading> {
      const season = await repository.season(seasonId);
      if (season === undefined) {
        throw missingSeason(seasonId);
      }
      return readMatches(text, timeZone, season);
    },
    async save(seasonId: string, matches: SaveMatches): Promise<Match[]> {
      const saved = await repository.write(seasonId, (season) => {
        const planned = matches.map(({ matchId, kickOff, ...match }) => ({
          ...match,
          ...placeAfter(
            match,
            season.matches.find(({ id }) => id === matchId)
          ),
          id: matchId,
          kickOff: Date.parse(kickOff),
        }));
        return checked(planned, season, (at) => `/matches/${at}`);
      });
      if (saved === undefined) {
        throw missingSeason(seasonId);
      }
      return saved.map(toMatch);
    },
    async update(matchId: string, change: MatchChange): Promise<MatchDetail> {
      const { seasonId } = await get(matchId);
      await repository.write(seasonId, (season) => {
        const match = season.matches.find(({ id }) => id === matchId);
        if (match === undefined) {
          throw missingMatch(matchId);
        }
        const { kickOff, homeTeamId = match.homeTeamId, awayTeamId = match.awayTeamId } = change;
        const planned = {
          ...match,
          ...placeAfter(change, match),
          homeTeamId,
          awayTeamId,
          kickOff: kickOff === undefined ? match.kickOff : Date.parse(kickOff),
        };
        return checked([planned], season, () => '');
      });
      return get(matchId);
    },
    async remove(matchId: string): Promise<void> {
      const { seasonId } = await get(matchId);
      if (!(await repository.remove(seasonId, matchId))) {
        await get(matchId);
        throw conflict('match.has_result', 'This match has its result already.', { matchId });
      }
    },
  };
}
