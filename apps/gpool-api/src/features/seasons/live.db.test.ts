import { expectProblem } from '@zigordev/test/app';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addCup, clearMatchData, hoursAgo } from '../../../test/cup.ts';
import { keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import type { SeasonDetail } from './schemas.ts';

interface Stream {
  readonly status: number;
  readonly news: () => string[];
}

const { server, nobody, callWith, headersOf, signIn } = useSignedInApp();
const leaving: AbortController[] = [];
const quiet = 1_100;

afterEach(async () => {
  for (const controller of leaving.splice(0)) {
    controller.abort();
  }
  await clearMatchData(server.app);
});

async function readInto(messages: string[], body: NonNullable<Response['body']>): Promise<void> {
  let buffer = '';
  for await (const text of body.pipeThrough(new TextDecoderStream())) {
    const frames = (buffer + text).split('\n\n');
    buffer = frames.pop() ?? '';
    messages.push(...frames.filter((frame) => frame.startsWith('event: change')));
  }
}

async function openStream(headers: Readonly<Record<string, string>>): Promise<Stream> {
  if (!server.app.server.listening) {
    await server.app.listen({ port: 0, host: '127.0.0.1' });
  }
  const { port } = server.app.server.address() as { readonly port: number };
  const controller = new AbortController();
  leaving.push(controller);
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/live`, {
    headers,
    signal: controller.signal,
  });
  const messages: string[] = [];
  if (response.body !== null) {
    readInto(messages, response.body).catch(() => undefined);
  }
  return {
    status: response.status,
    news: () => messages.map((message) => message.slice(message.indexOf('data: ') + 6)),
  };
}

function heard(stream: Stream, count: number): Promise<string[]> {
  return vi.waitFor(
    () => {
      expect(stream.news()).toHaveLength(count);
      return stream.news();
    },
    { timeout: 5_000, interval: 20 }
  );
}

describe('the live updates of the match data', () => {
  it('tell the keeper which season changed, and how, with nothing of what it holds', async () => {
    const headers = await headersOf(keeperEmail);
    const keeper = callWith(headers);
    const stream = await openStream(headers);
    expect(stream.status).toBe(200);
    const steps: ((season: SeasonDetail) => Promise<unknown>)[] = [
      ({ id, stages }) =>
        keeper('POST', `/api/v1/seasons/${id}/teams`, {
          teams: [
            { groupId: stages[0]?.groups[0]?.id, names: { en: 'Spain', es: 'España' } },
            { groupId: stages[0]?.groups[0]?.id, names: { en: 'Italy', es: 'Italia' } },
          ],
        }),
      ({ id }) => keeper('PATCH', `/api/v1/seasons/${id}`, { name: '2032' }),
      ({ id }) => keeper('DELETE', `/api/v1/seasons/${id}`),
    ];

    const response = await keeper('POST', '/api/v1/seasons', {
      competitionNames: { en: 'European Championship', es: 'Eurocopa' },
      name: '2028',
      format: { teams: 16, thirdPlace: false },
    });
    const season = response.json() as SeasonDetail;
    await heard(stream, 1);
    for (const [index, step] of steps.entries()) {
      await new Promise((resolve) => setTimeout(resolve, quiet));
      await step(season);
      await heard(stream, index + 2);
    }

    expect(stream.news().map((text) => JSON.parse(text) as unknown)).toEqual(
      ['season.created', 'season.updated', 'season.updated', 'season.deleted'].map((type) => ({
        channel: 'seasons',
        changes: [{ type, id: season.id }],
      }))
    );
  });

  it('tell it when one team changes or goes too', async () => {
    const headers = await headersOf('other-keeper@example.com');
    expect((await openStream(headers)).status).toBe(403);
    const keeper = await signIn(keeperEmail);
    const season = (
      await keeper('POST', '/api/v1/seasons', {
        competitionNames: { en: 'World Cup', es: 'Mundial' },
        name: '2030',
        format: { teams: 16, thirdPlace: false },
      })
    ).json() as SeasonDetail;
    const added = await keeper('POST', `/api/v1/seasons/${season.id}/teams`, {
      teams: [{ groupId: season.stages[0]?.groups[0]?.id, names: { en: 'Spain', es: 'España' } }],
    });
    const [team] = (added.json() as { items: { id: string }[] }).items;
    const stream = await openStream(await headersOf(keeperEmail));

    await keeper('PATCH', `/api/v1/teams/${team?.id}`, {
      names: { en: 'Spain B', es: 'España B' },
    });
    await heard(stream, 1);
    await new Promise((resolve) => setTimeout(resolve, quiet));
    await keeper('DELETE', `/api/v1/teams/${team?.id}`);

    const news = await heard(stream, 2);
    for (const text of news) {
      expect(JSON.parse(text)).toEqual({
        channel: 'seasons',
        changes: [{ type: 'season.updated', id: season.id }],
      });
    }
  });

  it('tell it when a squad grows, changes or shrinks', async () => {
    const headers = await headersOf(keeperEmail);
    const keeper = callWith(headers);
    const season = (
      await keeper('POST', '/api/v1/seasons', {
        competitionNames: { en: 'World Cup', es: 'Mundial' },
        name: '2030',
        format: { teams: 16, thirdPlace: false },
      })
    ).json() as SeasonDetail;
    const added = await keeper('POST', `/api/v1/seasons/${season.id}/teams`, {
      teams: [{ groupId: season.stages[0]?.groups[0]?.id, names: { en: 'Spain', es: 'España' } }],
    });
    const [team] = (added.json() as { items: { id: string }[] }).items;
    const stream = await openStream(headers);

    const squad = await keeper('POST', `/api/v1/teams/${team?.id}/players`, {
      players: [{ name: 'Pedri', position: 'midfielder', shirtNumber: 20 }],
    });
    const [player] = (squad.json() as { items: { id: string }[] }).items;
    await heard(stream, 1);
    await new Promise((resolve) => setTimeout(resolve, quiet));
    await keeper('PATCH', `/api/v1/players/${player?.id}`, { shirtNumber: 8 });
    await heard(stream, 2);
    await new Promise((resolve) => setTimeout(resolve, quiet));
    await keeper('DELETE', `/api/v1/players/${player?.id}`);

    const news = await heard(stream, 3);
    for (const text of news) {
      expect(JSON.parse(text)).toEqual({
        channel: 'seasons',
        changes: [{ type: 'season.updated', id: season.id }],
      });
    }
  });

  it('tell it when a match or a result comes or goes', async () => {
    const headers = await headersOf(keeperEmail);
    const keeper = callWith(headers);
    const cup = await addCup(keeper);
    const stream = await openStream(headers);

    const [match] = await cup.save(
      cup.planned(cup.round('matchday'), ['Spain', 'Croatia'], hoursAgo(3))
    );
    await heard(stream, 1);
    const steps = [
      () =>
        keeper('PUT', `/api/v1/matches/${match?.id}/result`, {
          afterNinetyMinutes: { home: 2, away: 1 },
          afterExtraTime: null,
          shootOut: null,
          bestPlayerId: null,
        }),
      () => keeper('DELETE', `/api/v1/matches/${match?.id}/result`),
      () => keeper('DELETE', `/api/v1/matches/${match?.id}`),
    ];
    for (const [index, step] of steps.entries()) {
      await new Promise((resolve) => setTimeout(resolve, quiet));
      expect((await step()).statusCode).toBeLessThan(300);
      await heard(stream, index + 2);
    }

    for (const text of stream.news()) {
      expect(JSON.parse(text)).toEqual({
        channel: 'seasons',
        changes: [{ type: 'season.updated', id: cup.season.id }],
      });
    }
  });

  it('are not for anyone else', async () => {
    const stranger = await signIn('ada@example.com');

    expectProblem(await nobody('GET', '/api/v1/live'), {
      status: 401,
      code: 'auth.unauthenticated',
    });
    expectProblem(await stranger('GET', '/api/v1/live'), { status: 403, code: 'auth.forbidden' });
  });
});
