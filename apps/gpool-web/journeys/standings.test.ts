import type pg from 'pg';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchPath } from '../src/lib/seasons.ts';
import { textsIn } from '../test/texts.ts';
import { addLeague, addPlayedMatch, forgetLeague, makePool, pickScore } from './pools.ts';
import {
  expectWithinBudget,
  forget,
  listening,
  openDatabase,
  pageOf,
  personOf,
  type Speed,
  showing,
  signIn,
  signUp,
  site,
  speedOf,
} from './support.ts';

const t = textsIn('en');
const player = personOf('Rosa Right', 'rosa');
const keeper = personOf('Karl Keeper', 'scorer');
const league = 'Journey Third League';
const pool = 'The neighbours';
const matchday = t('rounds.matchday', { number: 1 });

let db: pg.Client | undefined;
let browser: Browser | undefined;

async function openStandings(page: Page): Promise<void> {
  const places = page.getByRole('navigation', { name: t('nav.label') });
  await places.getByRole('link', { name: t('nav.standings') }).click();
  await page.getByRole('heading', { level: 1, name: t('nav.standings') }).waitFor();
}

async function earned(page: Page, counts: string): Promise<void> {
  const name = `1 ${t('members.you', { name: player.name })} ${counts}`;
  await page.getByRole('row', { name, exact: true }).waitFor();
}

async function enter(page: Page, result: Readonly<Record<string, string>>): Promise<void> {
  for (const [team, goals] of Object.entries(result)) {
    await page.getByRole('textbox', { name: t('result.goals', { team }) }).fill(goals);
  }
  await page.getByRole('button', { name: t('result.save') }).click();
  await page.getByRole('heading', { level: 1, name: matchday }).waitFor();
}

beforeAll(async () => {
  db = await openDatabase();
  await forgetLeague(db, league);
  await addLeague(db, league);
  await signUp(db, player);
  await signUp(db, keeper);
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  if (db !== undefined) {
    await forgetLeague(db, league);
    await forget(db, player);
    await forget(db, keeper);
    await db.end();
  }
});

describe('the journey of the points', () => {
  it('shows what a result gives in an open window, counts a corrected one again, and none once it is removed', async () => {
    const client = db as pg.Client;
    const { seasonId, matchId } = await addPlayedMatch(client, league, ['Spain', 'Croatia']);
    const match = new URL(matchPath(seasonId, matchId), site);
    const players = await pageOf(browser);
    const keepers = await pageOf(browser);
    const speeds: Record<string, Speed> = {};
    await showing(players, async () => {
      await players.goto(new URL('/sign-in', site).href);
      await signIn(players, player);
      await listening(players, async () => makePool(players, pool, league));
      await pickScore(client, player, matchId, [2, 1]);
      await openStandings(players);
      await players.getByText(t('standings.emptyTitle')).waitFor();

      await showing(keepers, async () => {
        await keepers.goto(new URL('/sign-in', site).href);
        await signIn(keepers, keeper);
        await keepers.getByText(t('pools.emptyTitle')).waitFor();
        await keepers.goto(match.href);
        await enter(keepers, { Spain: '2', Croatia: '1' });
      });
      await earned(players, '1 0 10');

      await listening(players, async () => players.reload());
      speeds['/p/[pool]/standings'] = await speedOf(players);
      await players.getByRole('link', { name: t('standings.thisRound') }).click();
      await players.getByRole('heading', { level: 2, name: matchday }).waitFor();
      await earned(players, '1 0 +10');

      await showing(keepers, async () => {
        await keepers.goto(match.href);
        await enter(keepers, { Spain: '3', Croatia: '1' });
      });
      await earned(players, '0 1 +5');

      await showing(keepers, async () => {
        await keepers.goto(match.href);
        await keepers.getByRole('button', { name: t('result.remove') }).click();
        await keepers.getByRole('button', { name: t('result.removeForGood'), exact: true }).click();
      });
      await players.getByText(t('standings.emptyTitle')).waitFor();
    });

    expectWithinBudget(speeds);
    expect(Object.keys(speeds)).toEqual(['/p/[pool]/standings']);
  });
});
