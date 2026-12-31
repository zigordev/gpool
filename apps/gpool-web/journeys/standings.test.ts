import type pg from 'pg';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Score } from '../src/lib/results.ts';
import { matchPath } from '../src/lib/seasons.ts';
import { listening } from '../test/listening.ts';
import { textsIn } from '../test/texts.ts';
import {
  addLeague,
  addMatch,
  forgetLeague,
  joinPool,
  landInPool,
  makePool,
  openMembers,
  openPlace,
  placeIn,
  startMatch,
} from './pools.ts';
import {
  expectWithinBudget,
  forget,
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
const teams = 'Spain – Croatia';
const playersPick = t('matches.picked', { home: 2, away: 1 });
const keepersPick = t('matches.picked', { home: 0, away: 0 });
const matchday = t('rounds.matchday', { number: 1 });

let db: pg.Client | undefined;
let browser: Browser | undefined;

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

async function showsEveryone(
  page: Page,
  people: Readonly<Record<string, readonly string[]>>
): Promise<void> {
  for (const [name, texts] of Object.entries(people)) {
    const row = page.getByRole('listitem').filter({ hasText: name });
    for (const text of texts) {
      await row.getByText(text, { exact: true }).waitFor();
    }
  }
}

async function earned(page: Page, counts: string): Promise<void> {
  const name = `1 ${t('members.you', { name: player.name })} ${counts}`;
  await page.getByRole('row', { name, exact: true }).waitFor();
}

async function choosePoints(page: Page): Promise<Speed> {
  const exactScore = t('scoring.pointsFor', { rule: t('rules.exactScore') });
  const save = page.getByRole('button', { name: t('scoring.save') });
  await openPlace(page, t('nav.scoring'));
  await listening(page, async () => page.reload());
  await page.getByRole('textbox', { name: exactScore }).fill('4');
  await save.click();
  await page.getByText(t('scoring.lessThanEasier')).waitFor();
  await page.getByText(t('rules.fourThreeTwo'), { exact: true }).click();
  const speed = await speedOf(page);
  await save.click();
  await page.getByRole('heading', { level: 1, name: t('rules.title') }).waitFor();
  await page.getByText(t('rules.points', { points: 4 }), { exact: true }).waitFor();
  return speed;
}

async function chooseLock(page: Page): Promise<Speed> {
  await placeIn(page, t('nav.locks')).click();
  await page.getByRole('heading', { level: 1, name: t('locks.title') }).waitFor();
  await listening(page, async () => page.reload());
  await page.getByRole('radio', { name: t('locks.roundStart') }).check();
  const speed = await speedOf(page);
  await page.getByRole('button', { name: t('locks.save') }).click();
  await page.getByRole('heading', { level: 1, name: t('rules.title') }).waitFor();
  await page.getByText(t('locks.atRoundStart')).waitFor();
  return speed;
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
  it('is saved and hidden from everyone else until the match starts, and open windows show what each result of the match gives, also after an admin changes the points and when the picks lock', async () => {
    const client = db as pg.Client;
    const { seasonId, matchId } = await addMatch(client, league, ['Spain', 'Croatia']);
    const match = new URL(matchPath(seasonId, matchId), site);
    const players = await pageOf(browser);
    const watching = await players.context().newPage();
    const keepers = await pageOf(browser);
    const about = await keepers.context().newPage();
    const speeds: Record<string, Speed> = {};
    await showing(players, async () => {
      await players.goto(new URL('/sign-in', site).href);
      await signIn(players, player);
      await listening(players, async () => makePool(players, pool, league));
      await missesPick(players, true);

      const link = await openMembers(players);
      await showing(keepers, async () => {
        await joinPool(keepers, keeper, pool, link);
        await openPlace(keepers, t('nav.picks'));
        await saving(keepers, { home: 0, away: 0 }, async () => press(keepers, 'Spain'));
      });

      await openPlace(players, t('nav.picks'));
      await saving(players, { home: 2, away: 1 }, async () => {
        await press(players, 'Spain', 3);
        await press(players, 'Croatia');
      });
      await players.getByText(t('picks.saved'), { exact: true }).waitFor();
      await listening(players, async () => players.reload());
      await missesPick(players, false);
      await showsPick(players, { Spain: '2', Croatia: '1' });

      await showing(watching, async () => {
        await watching.goto(site.href);
        await landInPool(watching);
        await watching.getByText(t('matches.yourPick', { home: 2, away: 1 })).waitFor();
        speeds['/p/[pool]/matches'] = await speedOf(watching);
        await watching.getByRole('link', { name: teams, exact: true }).click();
        await watching.getByRole('heading', { level: 1, name: teams }).waitFor();
        await watching.getByText(t('matches.hiddenText')).waitFor();
        expect(await watching.getByText(keeper.name).count()).toBe(0);
      });
      await showing(about, async () => {
        await about.goto(site.href);
        await landInPool(about);
        await openPlace(about, t('nav.pool'));
        await about.getByRole('link', { name: t('pools.members', { count: 2 }) }).click();
        await about.getByRole('link', { name: player.name }).click();
        await about.getByRole('heading', { level: 1, name: player.name }).waitFor();
        await about.getByText(t('standings.hiddenNote')).waitFor();
        expect(await about.getByText(playersPick).count()).toBe(0);
      });

      await startMatch(client, matchId);
      await press(players, 'Croatia');
      await players.getByText(t('picks.isLocked', { match: teams })).waitFor();
      await players.getByText(t('picks.emptyTitle')).waitFor();
      speeds['/p/[pool]/picks'] = await speedOf(players);
      await showing(watching, async () => {
        await listening(watching, async () => watching.reload());
        await showsEveryone(watching, {
          [player.name]: [playersPick],
          [keeper.name]: [keepersPick],
        });
        speeds['/p/[pool]/matches/[matchId]'] = await speedOf(watching);
      });
      await showing(about, async () => {
        await listening(about, async () => about.reload());
        await about.getByText(`${playersPick} · ${t('matches.started')}`).waitFor();
        speeds['/p/[pool]/standings/[memberId]'] = await speedOf(about);
      });

      await openPlace(players, t('nav.standings'));
      await players.getByText(t('standings.emptyTitle')).waitFor();

      await showing(keepers, async () => {
        await keepers.goto(match.href);
        await enter(keepers, { Spain: '2', Croatia: '1' });
      });
      await earned(players, '1 0 10');
      await showing(watching, async () => {
        await watching.getByRole('heading', { level: 1, name: 'Spain 2–1 Croatia' }).waitFor();
        await showsEveryone(watching, {
          [player.name]: [playersPick, '+10'],
          [keeper.name]: [keepersPick, '0'],
        });
      });
      await showing(about, async () => {
        await about.getByText(t('standings.summary', { place: 1, count: 2, points: 10 })).waitFor();
        await about.getByText(`${playersPick} · ${t('rules.exactScore')}`).waitFor();
        await about.getByText('+10', { exact: true }).waitFor();
      });

      speeds['/p/[pool]/manage/scoring'] = await choosePoints(players);
      speeds['/p/[pool]/manage/locks'] = await chooseLock(players);
      await showing(watching, async () => {
        await showsEveryone(watching, {
          [player.name]: [playersPick, '+4'],
          [keeper.name]: [keepersPick, '0'],
        });
      });
      await showing(about, async () => {
        await about.getByText(t('standings.summary', { place: 1, count: 2, points: 4 })).waitFor();
        await about.getByText('+4', { exact: true }).waitFor();
      });

      await openPlace(players, t('nav.standings'));
      await earned(players, '1 0 0 4');
      await listening(players, async () => players.reload());
      speeds['/p/[pool]/standings'] = await speedOf(players);
      await players.getByRole('link', { name: t('standings.thisRound') }).click();
      await players.getByRole('heading', { level: 2, name: matchday }).waitFor();
      await earned(players, '1 0 0 +4');

      await showing(keepers, async () => {
        await keepers.goto(match.href);
        await enter(keepers, { Spain: '3', Croatia: '1' });
      });
      await earned(players, '0 0 1 +2');
      await showing(watching, async () => {
        await showsEveryone(watching, { [player.name]: [playersPick, '+2'] });
      });

      await showing(keepers, async () => {
        await keepers.goto(match.href);
        await keepers.getByRole('button', { name: t('result.remove') }).click();
        await keepers.getByRole('button', { name: t('result.removeForGood'), exact: true }).click();
      });
      await players.getByText(t('standings.emptyTitle')).waitFor();
    });

    expectWithinBudget(speeds);
    expect(Object.keys(speeds)).toEqual([
      '/p/[pool]/matches',
      '/p/[pool]/picks',
      '/p/[pool]/matches/[matchId]',
      '/p/[pool]/standings/[memberId]',
      '/p/[pool]/manage/scoring',
      '/p/[pool]/manage/locks',
      '/p/[pool]/standings',
    ]);
  });
});
