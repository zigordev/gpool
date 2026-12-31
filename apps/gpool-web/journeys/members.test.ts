import type pg from 'pg';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { listening } from '../test/listening.ts';
import { textsIn } from '../test/texts.ts';
import { addLeague, forgetLeague, joinPool, makePool, openMembers, openPlace } from './pools.ts';
import {
  expectWithinBudget,
  forget,
  openDatabase,
  type Person,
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
const maker = personOf('Nora Maker', 'nora');
const helper = personOf('Omar Helper', 'omar');
const guest = personOf('Pia Passing', 'pia');
const league = 'Journey Second League';
const firstName = 'Sunday lunch';
const pool = 'Sunday dinner';
const note = 'Dinner is at nine.';

let db: pg.Client | undefined;
let browser: Browser | undefined;

async function join(page: Page, person: Person, link: URL): Promise<void> {
  await joinPool(page, person, firstName, link);
  await openPlace(page, t('nav.pool'));
  await page.getByText(t('history.joined', { name: person.name })).waitFor();
}

async function changeSettings(page: Page): Promise<Speed> {
  await openPlace(page, t('nav.settings'));
  await listening(page, async () => page.reload());
  await page.getByRole('textbox', { name: t('poolForm.name') }).fill(pool);
  await page.getByRole('textbox', { name: t('settings.limit') }).fill('3');
  await page.getByRole('textbox', { name: t('settings.note') }).fill(note);
  const speed = await speedOf(page);
  await page.getByRole('button', { name: t('settings.save') }).click();
  return speed;
}

async function readsSettings(page: Page): Promise<void> {
  await page.getByText(`${pool} · ${league} 2028-29`).waitFor();
  await page.getByText(note).waitFor();
}

async function openMember(page: Page, { name }: Person): Promise<void> {
  await page.getByRole('main').getByRole('link', { name }).click();
  await page.getByRole('heading', { level: 1, name }).waitFor();
}

async function leave(page: Page, question: string): Promise<void> {
  await page.getByRole('link', { name: t('members.toAccount') }).click();
  await page.getByRole('button', { name: t('leaving.start') }).click();
  await page.getByRole('alert').getByText(question).waitFor();
  await page.getByRole('button', { name: t('leaving.confirm'), exact: true }).click();
  await page.getByText(t('leaving.left', { pool })).waitFor();
  await page.getByText(t('leaving.none')).waitFor();
}

beforeAll(async () => {
  db = await openDatabase();
  await forgetLeague(db, league);
  await addLeague(db, league);
  for (const person of [maker, helper, guest]) {
    await signUp(db, person);
  }
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  if (db !== undefined) {
    await forgetLeague(db, league);
    for (const person of [maker, helper, guest]) {
      await forget(db, person);
    }
    await db.end();
  }
});

describe('the journey of the members', () => {
  it('renames the pool, limits it and pins a note, which everyone reads at once, names an admin, who removes somebody, and ends the pool once the last one leaves', async () => {
    const makers = await pageOf(browser);
    const helpers = await pageOf(browser);
    const guests = await pageOf(browser);
    const speeds: Record<string, Speed> = {};
    await showing(makers, async () => {
      await makers.goto(new URL('/sign-in', site).href);
      await signIn(makers, maker);
      await listening(makers, async () => makePool(makers, firstName, league));
      const link = await openMembers(makers);
      await showing(helpers, async () => join(helpers, helper, link));
      await showing(guests, async () => join(guests, guest, link));

      speeds['/p/[pool]/manage/settings'] = await changeSettings(makers);
      await readsSettings(makers);
      await showing(helpers, async () => readsSettings(helpers));
      await showing(guests, async () => readsSettings(guests));

      await openPlace(makers, t('nav.members'));
      await makers.getByText(t('members.full')).waitFor();
      await openMember(makers, helper);
      await makers.getByRole('button', { name: t('pools.admin') }).click();
      await showing(helpers, async () => {
        const [name, person] = [maker.name, helper.name];
        await helpers.getByText(t('history.adminNamed', { name, person })).waitFor();

        await openMembers(helpers);
        await listening(helpers, async () => helpers.reload());
        speeds['/p/[pool]/members'] = await speedOf(helpers);
        await openMember(helpers, guest);
        await helpers.getByRole('button', { name: t('member.remove') }).click();
        await helpers.getByRole('button', { name: t('member.removeConfirm'), exact: true }).click();
        await helpers.getByText(t('member.gone', { name: guest.name })).waitFor();
        await helpers.getByRole('heading', { level: 1, name: t('members.title') }).waitFor();
      });
      await showing(guests, async () => {
        await guests.getByText(t('leaving.notInIt', { pool })).waitFor();
        await guests.getByText(t('pools.emptyTitle')).waitFor();
        expect(new URL(guests.url()).pathname).toBe('/pools');
      });

      await openMembers(makers);
      await leave(makers, t('leaving.questionAtOnce', { pool }));
      await showing(helpers, async () => {
        const alone = t('pools.members', { count: 1 });
        await helpers.getByRole('heading', { level: 2, name: alone }).waitFor();
        await leave(helpers, t('leaving.closes', { pool }));
      });
      expect((await fetch(link)).status).toBe(404);
    });

    expectWithinBudget(speeds);
    expect(Object.keys(speeds)).toEqual(['/p/[pool]/manage/settings', '/p/[pool]/members']);
  });
});
