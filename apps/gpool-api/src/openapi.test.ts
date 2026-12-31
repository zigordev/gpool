import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { documentFile, renderOpenapi } from './openapi.ts';

describe('the committed OpenAPI file', () => {
  it('is the document the code describes. Run pnpm --dir apps/gpool-api run openapi after a change', async () => {
    const committed: unknown = JSON.parse(readFileSync(documentFile, 'utf8'));

    expect(committed).toEqual(JSON.parse(await renderOpenapi()));
  });

  it('describes every endpoint, each with its operation id', async () => {
    const document = JSON.parse(await renderOpenapi()) as {
      paths: Record<string, Record<string, { operationId: string }>>;
    };
    const operations = Object.values(document.paths).flatMap((path) =>
      Object.values(path).map((operation) => operation.operationId)
    );

    expect(operations.sort()).toEqual([
      'acceptInvitation',
      'addPlayers',
      'addTeams',
      'createPool',
      'createSeason',
      'declinePoolRequest',
      'deleteSeason',
      'getBracketPicks',
      'getMatch',
      'getMe',
      'getPool',
      'getPoolMatch',
      'getPoolMember',
      'getPoolRound',
      'getPoolRules',
      'getPoolStandings',
      'getRound',
      'getSeason',
      'getTeam',
      'letInPoolMember',
      'listInvitations',
      'listOpenSeasons',
      'listPoolChanges',
      'listPoolMembers',
      'listPoolRequests',
      'listPoolRounds',
      'listPools',
      'listRuleSets',
      'listSeasons',
      'readMatches',
      'readPlayers',
      'readTeams',
      'registerDevice',
      'removeDevice',
      'removeMatch',
      'removePlayer',
      'removePoolMember',
      'removeResult',
      'removeTeam',
      'replaceInvitation',
      'saveGroupPick',
      'saveMatches',
      'savePoolRules',
      'saveResult',
      'saveScorePick',
      'saveWinnerPick',
      'updateMatch',
      'updatePlayer',
      'updatePool',
      'updatePoolMember',
      'updateSeason',
      'updateTeam',
    ]);
  });
});
