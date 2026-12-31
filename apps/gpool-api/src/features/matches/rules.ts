import type { RoundKind, StageKind } from '../seasons/formats.ts';
import type { SeasonTeam } from './rows.ts';

export interface SeasonRound {
  readonly id: string;
  readonly stage: StageKind;
  readonly kind: RoundKind;
  readonly position: number;
  readonly matchCount: number;
}

export interface Pair {
  readonly homeTeamId: string | null;
  readonly awayTeamId: string | null;
}

export interface Sides extends Pair {
  readonly homeOrigin: string | null;
  readonly awayOrigin: string | null;
}

export interface PlannedMatch extends Sides {
  readonly id: string | null;
  readonly roundId: string;
  readonly number: number | null;
  readonly kickOff: number;
}

export interface SeasonPlan {
  readonly rounds: readonly SeasonRound[];
  readonly teams: readonly SeasonTeam[];
}

export type BrokenRule =
  'team_missing' | 'groups_differ' | 'teams_met' | 'round_full' | 'team_busy';

export function teamsIn({ homeTeamId, awayTeamId }: Pair): string[] {
  return [homeTeamId, awayTeamId].filter((id) => id !== null).sort();
}

export function meetingOf(pair: Pair): string | undefined {
  const teams = teamsIn(pair);
  return teams.length === 2 ? teams.join(' ') : undefined;
}

export function roundsOf(
  stage: StageKind,
  { rounds }: Pick<SeasonPlan, 'rounds'>
): readonly SeasonRound[] {
  return rounds.filter((round) => round.stage === stage);
}

function tableRuleBrokenBy(
  match: PlannedMatch,
  others: readonly PlannedMatch[],
  season: SeasonPlan
): BrokenRule | undefined {
  const playing = teamsIn(match);
  if (playing.length < 2) {
    return 'team_missing';
  }
  const groupOf = new Map(season.teams.map(({ id, groupId }) => [id, groupId]));
  const [group, otherGroup] = playing.map((id) => groupOf.get(id));
  if (group !== otherGroup) {
    return 'groups_differ';
  }
  const tables = roundsOf('table', season).map(({ id }) => id);
  const opponents = season.teams.filter(({ groupId }) => groupId === group).length - 1;
  const meeting = meetingOf(match);
  const met = others.filter(
    (other) => tables.includes(other.roundId) && meetingOf(other) === meeting
  );
  return met.length >= Math.ceil(tables.length / opponents) ? 'teams_met' : undefined;
}

export function ruleBrokenBy(
  match: PlannedMatch,
  others: readonly PlannedMatch[],
  season: SeasonPlan
): BrokenRule | undefined {
  const round = season.rounds.find(({ id }) => id === match.roundId);
  const broken = round?.stage === 'table' ? tableRuleBrokenBy(match, others, season) : undefined;
  if (broken !== undefined) {
    return broken;
  }
  const inRound = others.filter(({ roundId }) => roundId === match.roundId);
  if (inRound.length >= (round?.matchCount ?? 0)) {
    return 'round_full';
  }
  const busy = new Set(inRound.flatMap(teamsIn));
  return teamsIn(match).some((id) => busy.has(id)) ? 'team_busy' : undefined;
}
