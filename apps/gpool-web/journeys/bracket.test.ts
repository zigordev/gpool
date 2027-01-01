import type pg from 'pg';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { listening } from '../test/listening.ts';
import { textsIn } from '../test/texts.ts';
import {
  type AddedMatch,
  addCup,
  forgetLeague,
  makePool,
  openPlace,
  playCup,
  savePoints,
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
const player = personOf('Berta Bracket', 'bracket');
const cup = 'Journey Nations Cup';
const pool = 'The cousins';
const orders = ['Croatia', 'Spain', 'Italy', 'Germany', 'Poland', 'Austria'];
const chosen = (count: number) => t('bracket.count', { chosen: count, count: 9 });

let db: pg.Client | undefined;
let browser: Browser | undefined;
let opener: AddedMatch | undefined;

async function tap(page: Page, team: string): Promise<void> {
  const saved = page.waitForResponse(
    (answer) => answer.url().includes('/group-picks/') && answer.ok()
  );
  await page.getByRole('button', { name: team }).click();
  await saved;
}

async function win(page: Page, match: string, team: string): Promise<number> {
  const answered = page.waitForResponse((answer) => answer.url().includes('/winner-picks/'));
  await page.getByRole('group', { name: match }).getByText(team).click();
  return (await answered).status();
}

async function hasPoints(page: Page, counts: string, mark: string[] = []): Promise<void> {
  const cells = ['1', ...mark, t('members.you', { name: player.name }), counts];
  await page.getByRole('row', { name: cells.join(' '), exact: true }).waitFor();
}

beforeAll(async () => {
  db = await openDatabase();
  await forgetLeague(db, cup);
  opener = await addCup(db, cup);
  await signUp(db, player);
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  if (db !== undefined) {
    await forgetLeague(db, cup);
    await forget(db, player);
    await db.end();
  }
});

describe('the journey of a bracket', () => {
  it('goes from the groups to the champion, is known in every window, ends when the first match starts, and earns points that an admin chooses', async ({
    expect,
  }) => {
    const client = db as pg.Client;
    const { seasonId, matchId } = opener as AddedMatch;
    const page = await pageOf(browser);
    const watching = await page.context().newPage();
    const speeds: Record<string, Speed> = {};
    await showing(page, async () => {
      await page.goto(new URL('/sign-in', site).href);
      await signIn(page, player);
      await listening(page, async () => makePool(page, pool, cup));
      await openPlace(page, t('nav.picks'));
      await page.getByText(chosen(0)).waitFor();
      await showing(watching, async () => {
        await listening(watching, async () => watching.goto(page.url()));
        await watching.getByText(chosen(0)).waitFor();
      });

      await page.getByRole('link', { name: t('bracket.fillIn') }).click();
      await page.getByRole('heading', { level: 1, name: t('bracket.title') }).waitFor();
      await listening(page, async () => page.reload());
      for (const team of orders) {
        await tap(page, team);
      }
      expect(await win(page, 'Croatia – Poland', 'Croatia')).toBe(200);
      expect(await win(page, 'Germany – Spain', 'Spain')).toBe(200);
      expect(await win(page, 'Croatia – Spain', 'Spain')).toBe(200);
      await page.getByText(t('picks.saved'), { exact: true }).waitFor();
      speeds['/p/[pool]/picks/bracket'] = await speedOf(page);
      await showing(watching, async () => {
        await watching.getByText(chosen(9)).waitFor();
      });

      await startMatch(client, matchId);
      expect(await win(page, 'Croatia – Spain', 'Croatia')).toBe(409);
      await page.getByText(t('bracket.isLocked')).waitFor();
      await page.getByText(t('picks.locked'), { exact: true }).waitFor();
      const final = page.getByRole('list', { name: 'Croatia – Spain' }).getByRole('listitem');
      expect(await final.allInnerTexts()).toEqual(['Croatia', expect.stringMatching(/^Spain/)]);
      await final
        .filter({ hasText: t('matches.yours') })
        .filter({ hasText: 'Spain' })
        .waitFor();
      await showing(watching, async () => {
        await watching.reload();
        await watching.getByText('Spain', { exact: true }).waitFor();
        await watching.getByRole('link', { name: t('bracket.see') }).waitFor();
      });

      await playCup(client, seasonId);
      const byGame = watching.getByRole('link', { name: t('standings.byGame') });
      await showing(watching, async () => {
        await openPlace(watching, t('nav.standings'));
        await byGame.click();
        await watching.getByRole('columnheader', { name: t('bracket.title') }).waitFor();
        await hasPoints(watching, '0 0 0');
        await listening(watching, async () => watching.reload());
      });
      speeds['/p/[pool]/manage/scoring'] = await savePoints(page, async () => {
        const champion = t('scoring.pointsFor', { rule: t('bracket.champion') });
        await page.getByRole('textbox', { name: champion }).fill('20');
      });
      await page
        .getByRole('listitem')
        .filter({ hasText: t('bracket.champion') })
        .getByText(t('rules.points', { points: 20 }))
        .waitFor();
      await showing(watching, async () => {
        await hasPoints(watching, '0 72 72', [t('standings.same')]);
        speeds['/p/[pool]/standings?view=game'] = await speedOf(watching);
      });

      await savePoints(page, async () => {
        await page.getByRole('checkbox', { name: t('bracket.title') }).uncheck();
      });
      await showing(watching, async () => {
        await hasPoints(watching, '0 0 0');
        await byGame.waitFor({ state: 'detached' });
      });
    });

    expectWithinBudget(speeds);
  });
});
