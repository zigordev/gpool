import type pg from 'pg';
import { type Browser, chromium } from 'playwright';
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
const keeper = personOf('Karen Keeper', 'keeper');
const cup = { en: 'Journey Cup', es: 'Copa del Viaje' };
const title = `${cup.en} 2028`;

let db: pg.Client | undefined;
let browser: Browser | undefined;

async function forgetCup(client: pg.Client): Promise<void> {
  await client.query(
    `DELETE FROM matches USING rounds, stages, seasons, competitions
    WHERE round_id = rounds.id AND stage_id = stages.id AND season_id = seasons.id
    AND competition_id = competitions.id AND name_en = $1`,
    [cup.en]
  );
  await client.query(
    'DELETE FROM seasons USING competitions WHERE competition_id = competitions.id AND name_en = $1',
    [cup.en]
  );
  await client.query('DELETE FROM competitions WHERE name_en = $1', [cup.en]);
}

beforeAll(async () => {
  db = await openDatabase();
  await forgetCup(db);
  await signUp(db, keeper);
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  if (db !== undefined) {
    await forgetCup(db);
    await forget(db, keeper);
    await db.end();
  }
});

describe("the keeper's journey", () => {
  it('adds a competition, pastes its teams, a squad and its matches, gives one its place in the bracket and its result, and deletes it all', async () => {
    const context = await (browser as Browser).newContext({
      locale: 'en',
      timezoneId: 'America/Bogota',
    });
    await context.addInitScript(watchSpeed);
    const page = await context.newPage();
    const speeds: Record<string, Speed> = {};
    try {
      await showing(page, async () => {
        await page.goto(new URL('/sign-in', site).href);
        await fillSignIn(page, keeper);
        await sendSignIn(page);
        const menu = t('accountMenu.label', { name: keeper.name });
        await page.getByRole('button', { name: menu }).click();
        await page.getByRole('menuitem', { name: t('accountMenu.data') }).click();
        await page.getByRole('heading', { level: 1, name: t('data.title') }).waitFor();

        await page.getByRole('link', { name: t('data.add') }).click();
        await page.getByRole('textbox', { name: t('seasonForm.nameEn') }).fill(cup.en);
        await page.getByRole('textbox', { name: t('seasonForm.nameEs') }).fill(cup.es);
        await page.getByRole('textbox', { name: t('seasonForm.season') }).fill('2028');
        await page.getByText(t('seasonForm.teams16')).click();
        await page.getByRole('button', { name: t('seasonForm.add') }).click();
        await page.getByRole('heading', { level: 1, name: title }).waitFor();

        await page.getByRole('link', { name: t('season.addTeams') }).click();
        await page
          .getByRole('textbox', { name: t('teamList.label') })
          .fill('A: España, Croacia, Italia, Albania\nGroup B\nPortugal\nTurkey');
        await page.getByRole('button', { name: t('pasteList.check') }).click();
        await page.getByRole('button', { name: t('teamList.save', { count: 6 }) }).click();
        await page.getByRole('heading', { level: 1, name: title }).waitFor();
        await page.getByText(t('season.known', { known: 6, all: 16 })).waitFor();

        await page.getByRole('link', { name: 'Albania' }).click();
        await page.getByRole('heading', { level: 1, name: 'Albania' }).waitFor();
        await page.getByRole('link', { name: t('squad.edit'), exact: true }).click();
        await page.getByRole('combobox', { name: t('team.group') }).click();
        await page.getByRole('option', { name: t('season.group', { name: 'C' }) }).click();
        await page.getByRole('button', { name: t('team.save') }).click();

        await page.getByRole('link', { name: t('squad.add') }).click();
        await page
          .getByRole('textbox', { name: t('playerList.label') })
          .fill('No.\tPos.\tPlayer\tClub\n1\tGK\tAna Ruiz\tCity\n9\tFW\tEva Sanz\tUnited');
        await page.getByRole('button', { name: t('pasteList.check') }).click();
        await page.getByRole('button', { name: t('playerList.save', { count: 2 }) }).click();
        await page.getByRole('link', { name: '9 Eva Sanz' }).click();
        await page.getByRole('textbox', { name: t('player.shirtNumber') }).fill('10');
        await page.getByRole('button', { name: t('player.save') }).click();
        await page.getByRole('link', { name: '10 Eva Sanz' }).waitFor();

        await page.getByRole('link', { name: title }).click();
        await page.getByText(t('season.known', { known: 1, all: 4 })).waitFor();
        await page.getByText(t('season.playerCount', { count: 2 })).waitFor();

        await page.getByRole('link', { name: t('season.addMatches') }).click();
        await page
          .getByRole('textbox', { name: t('matchList.label') })
          .fill(
            '12 June 2026\n18:00 Spain - Croatia\nQuarter-finals\n3 July 2026 15:00 Italy - Albania'
          );
        await page.getByRole('button', { name: t('pasteList.check') }).click();
        await page.getByRole('button', { name: t('matchList.save', { count: 2 }) }).click();
        await page.getByRole('heading', { level: 1, name: title }).waitFor();
        await page.getByText(t('season.known', { known: 2, all: 31 })).waitFor();
        await page.getByText('Fri, Jun 12, 18:00').waitFor();

        await page
          .getByRole('link', { name: 'Italy – Albania' })
          .filter({ hasText: t('season.numberMissing') })
          .click();
        await page.getByRole('textbox', { name: t('matchForm.number') }).fill('25');
        await page.getByRole('textbox', { name: t('matchForm.homeOrigin') }).fill('1A');
        await page.getByRole('textbox', { name: t('matchForm.awayOrigin') }).fill('2C');
        await page.getByRole('button', { name: t('matchForm.save') }).click();
        await page.getByText(t('match.number', { number: 25 })).waitFor();
        for (const team of ['Italy', 'Albania']) {
          await page.getByRole('button', { name: t('result.moreGoals', { team }) }).click();
        }
        await page.getByRole('combobox', { name: t('result.ended') }).click();
        await page.getByRole('option', { name: t('result.onPenalties') }).click();
        for (const team of ['Italy', 'Albania', 'Albania']) {
          await page.getByRole('button', { name: t('result.moreKicks', { team }) }).click();
        }
        await page.getByRole('combobox', { name: t('result.best') }).click();
        await page.getByRole('option', { name: 'Eva Sanz · Albania' }).click();
        await page.getByRole('button', { name: t('result.save') }).click();
        await page.getByRole('heading', { level: 1, name: t('rounds.quarterFinals') }).waitFor();
        await page.getByText(t('match.onPenalties', { home: 0, away: 1 })).waitFor();

        await page.goto(new URL('/data', site).href);
        const row = page.getByRole('link', { name: title });
        expect(await row.textContent()).toContain(t('rounds.missingResults', { count: 1 }));
        speeds['/data'] = await speedOf(page);
        await row.click();
        await page.getByRole('link', { name: t('season.edit'), exact: true }).click();
        await page.getByRole('button', { name: t('seasonForm.delete') }).click();
        await page.getByRole('button', { name: t('seasonForm.deleteForGood') }).click();
        await page.getByRole('heading', { level: 1, name: t('data.title') }).waitFor();
        await row.waitFor({ state: 'detached' });
      });
    } finally {
      await context.close();
    }

    expectWithinBudget(speeds);
    expect(Object.keys(speeds)).toEqual(['/data']);
  });
});
