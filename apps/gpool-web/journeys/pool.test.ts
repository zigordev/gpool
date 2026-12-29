import type pg from 'pg';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { textsIn } from '../test/texts.ts';
import {
  expectWithinBudget,
  fillSignIn,
  forget,
  openDatabase,
  personOf,
  type Speed,
  sendSignIn,
  showing,
  signUp,
  site,
  speedOf,
  watchSpeed,
} from './support.ts';

const t = textsIn('en');
const grace = personOf('Grace Hopper', 'grace');
const stranger = personOf('Sam Stranger', 'stranger');
const league = 'Journey League';
const title = `${league} 2028-29`;
const pool = 'The office';
const made = t('history.poolMade', { name: grace.name });

let db: pg.Client | undefined;
let browser: Browser | undefined;

async function forgetLeague(client: pg.Client): Promise<void> {
  await client.query(
    `DELETE FROM pools USING seasons, competitions
    WHERE season_id = seasons.id AND competition_id = competitions.id AND name_en = $1`,
    [league]
  );
  await client.query(
    'DELETE FROM seasons USING competitions WHERE competition_id = competitions.id AND name_en = $1',
    [league]
  );
  await client.query('DELETE FROM competitions WHERE name_en = $1', [league]);
}

async function addLeague(client: pg.Client): Promise<void> {
  await client.query(
    `WITH competition AS (
      INSERT INTO competitions (name_en, name_es) VALUES ($1, 'Liga del Viaje') RETURNING id
    ), season AS (
      INSERT INTO seasons (competition_id, name, team_count)
      SELECT id, '2028-29', 20 FROM competition RETURNING id
    ), stage AS (
      INSERT INTO stages (season_id, position, kind) SELECT id, 1, 'table' FROM season RETURNING id
    )
    INSERT INTO rounds (stage_id, position, kind, match_count)
    SELECT id, 1, 'matchday', 10 FROM stage`,
    [league]
  );
}

async function openYourPools(page: Page): Promise<void> {
  const listening = page.waitForResponse((answer) => answer.url().endsWith('/api/v1/live'));
  await page.goto(new URL('/pools', site).href);
  await page.getByText(t('pools.emptyTitle')).waitFor();
  await listening;
}

async function makePool(page: Page): Promise<void> {
  await page.getByRole('link', { name: t('pools.make') }).click();
  await page.getByRole('textbox', { name: t('poolForm.name') }).fill(pool);
  await page.getByRole('radio', { name: title }).check();
  await page.getByRole('button', { name: t('poolForm.make') }).click();
  await page.getByRole('heading', { level: 1, name: t('nav.pool'), exact: true }).waitFor();
  await page.getByText(`${pool} · ${title}`).waitFor();
  await page.getByRole('heading', { name: t('pools.members', { count: 1 }) }).waitFor();
}

async function walkPlaces(page: Page): Promise<void> {
  const places = page.getByRole('navigation', { name: t('nav.label') });
  for (const place of ['nav.matches', 'nav.picks', 'nav.standings', 'nav.pool'] as const) {
    await places.getByRole('link', { name: t(place) }).click();
    await page.getByRole('heading', { level: 1, name: t(place), exact: true }).waitFor();
  }
  await page.getByRole('link', { name: t('pool.allChanges') }).click();
  await page.getByRole('heading', { level: 1, name: t('history.title') }).waitFor();
  await page.getByText(made).waitFor();
}

beforeAll(async () => {
  db = await openDatabase();
  await forgetLeague(db);
  await addLeague(db);
  await signUp(db, grace);
  await signUp(db, stranger);
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  if (db !== undefined) {
    await forgetLeague(db);
    await forget(db, grace);
    await forget(db, stranger);
    await db.end();
  }
});

describe("a pool's journey", () => {
  it('makes a pool, which another window shows at once, walks its places and keeps it from anyone else', async () => {
    const inside = await (browser as Browser).newContext({ locale: 'en' });
    const outside = await (browser as Browser).newContext({ locale: 'en' });
    await inside.addInitScript(watchSpeed);
    const page = await inside.newPage();
    const secondWindow = await inside.newPage();
    const strangers = await outside.newPage();
    const speeds: Record<string, Speed> = {};
    try {
      await showing(page, async () => {
        await page.goto(new URL('/sign-in', site).href);
        await fillSignIn(page, grace);
        await sendSignIn(page);
        await page.getByText(t('pools.emptyTitle')).waitFor();
        await showing(secondWindow, async () => openYourPools(secondWindow));

        await makePool(page);
        const address = page.url();
        const listed = secondWindow.getByRole('link', { name: pool });
        await showing(secondWindow, async () => listed.waitFor());
        await walkPlaces(page);

        await page.goto(site.href);
        await page.waitForURL(address);
        await page.getByText(made).waitFor();
        speeds['/p/[pool]'] = await speedOf(page);

        await showing(strangers, async () => {
          await strangers.goto(address);
          await fillSignIn(strangers, stranger);
          await sendSignIn(strangers);
          await strangers.waitForURL(address);
          const missing = strangers.getByRole('heading', { name: t('notFound.title') });
          await missing.waitFor();
          expect((await strangers.goto(`${address}/history`))?.status()).toBe(404);
        });
      });
    } finally {
      await inside.close();
      await outside.close();
    }

    expectWithinBudget(speeds);
    expect(Object.keys(speeds)).toEqual(['/p/[pool]']);
  });
});
