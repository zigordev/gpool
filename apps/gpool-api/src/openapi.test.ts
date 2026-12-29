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
      'addPlayers',
      'addTeams',
      'createPool',
      'createSeason',
      'deleteSeason',
      'getMatch',
      'getMe',
      'getPool',
      'getRound',
      'getSeason',
      'getTeam',
      'listOpenSeasons',
      'listPoolChanges',
      'listPoolMembers',
      'listPools',
      'listSeasons',
      'readMatches',
      'readPlayers',
      'readTeams',
      'registerDevice',
      'removeDevice',
      'removeMatch',
      'removePlayer',
      'removeResult',
      'removeTeam',
      'saveMatches',
      'saveResult',
      'updateMatch',
      'updatePlayer',
      'updateSeason',
      'updateTeam',
    ]);
  });
});
