import type pg from 'pg';
import { type Browser, chromium, type Locator, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Score } from '../src/lib/results.ts';
import { matchPath } from '../src/lib/seasons.ts';
import { textsIn } from '../test/texts.ts';
import { addLeague, addMatch, forgetLeague, makePool, startMatch } from './pools.ts';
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

function placeIn(page: Page, name: string, description?: string): Locator {
  const places = page.getByRole('navigation', { name: t('nav.label') });
  return places.getByRole('link', { name, description });
}

async function open(page: Page, name: string): Promise<void> {
  await placeIn(page, name).click();
  await page.getByRole('heading', { level: 1, name }).waitFor();
}

async function missesPick(page: Page, isMissing: boolean): Promise<void> {
  const marked = placeIn(page, t('nav.picks'), t('picks.missing', { count: 1 }));
  await expect.poll(async () => marked.isVisible()).toBe(isMissing);
}

async function press(page: Page, team: string, times = 1): Promise<void> {
  const more = page.getByRole('button', { name: t('result.moreGoals', { team }) });
  for (let pressed = 0; pressed < times; pressed += 1) {
    await more.click();
  }
}

async function saving(page: Page, pick: Score, enterIt: () => Promise<void>): Promise<void> {
  const saved = page.waitForResponse((answer) => {
    if (!answer.url().includes('/score-picks/')) {
      return false;
    }
    const { home, away } = answer.request().postDataJSON() as Score;
    return answer.ok() && home === pick.home && away === pick.away;
  });
  await enterIt();
  await saved;
}

async function showsPick(page: Page, pick: Readonly<Record<string, string>>): Promise<void> {
  for (const [team, goals] of Object.entries(pick)) {
    const shown = page.getByRole('textbox', { name: t('result.goals', { team }) });
    expect(await shown.inputValue(), team).toBe(goals);
  }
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

describe('the journey of a pick', () => {
  it('saves it until the match starts, and shows in an open window what each result of the match gives', async () => {
    const client = db as pg.Client;
    const { seasonId, matchId } = await addMatch(client, league, ['Spain', 'Croatia']);
    const match = new URL(matchPath(seasonId, matchId), site);
    const players = await pageOf(browser);
    const keepers = await pageOf(browser);
    const speeds: Record<string, Speed> = {};
    await showing(players, async () => {
      await players.goto(new URL('/sign-in', site).href);
      await signIn(players, player);
      await listening(players, async () => makePool(players, pool, league));
      await missesPick(players, true);

      await open(players, t('nav.picks'));
      await saving(players, { home: 2, away: 1 }, async () => {
        await press(players, 'Spain', 3);
        await press(players, 'Croatia');
      });
      await players.getByText(t('picks.saved'), { exact: true }).waitFor();
      await listening(players, async () => players.reload());
      await missesPick(players, false);
      await showsPick(players, { Spain: '2', Croatia: '1' });

      await startMatch(client, matchId);
      await press(players, 'Croatia');
      await players.getByText(t('picks.isLocked', { match: 'Spain – Croatia' })).waitFor();
      await players.getByText(t('picks.emptyTitle')).waitFor();
      speeds['/p/[pool]/picks'] = await speedOf(players);

      await open(players, t('nav.standings'));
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
    expect(Object.keys(speeds)).toEqual(['/p/[pool]/picks', '/p/[pool]/standings']);
  });
});
