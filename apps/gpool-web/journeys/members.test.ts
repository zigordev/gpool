import type pg from 'pg';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { textsIn } from '../test/texts.ts';
import { addLeague, forgetLeague, makePool, openMembers } from './pools.ts';
import {
  expectWithinBudget,
  forget,
  listening,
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
const pool = 'Sunday lunch';

let db: pg.Client | undefined;
let browser: Browser | undefined;

async function join(page: Page, person: Person, link: URL): Promise<void> {
  const next = encodeURIComponent(`${link.pathname}${link.search}`);
  await page.goto(new URL(`/sign-in?next=${next}`, site).href);
  await signIn(page, person);
  await page.getByRole('button', { name: t('invitation.join', { pool }) }).click();
  await listening(page, async () =>
    page.getByText(t('history.joined', { name: person.name })).waitFor()
  );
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
  it('names an admin, who removes somebody, and ends the pool once the last one leaves', async () => {
    const makers = await pageOf(browser);
    const helpers = await pageOf(browser);
    const guests = await pageOf(browser);
    const speeds: Record<string, Speed> = {};
    await showing(makers, async () => {
      await makers.goto(new URL('/sign-in', site).href);
      await signIn(makers, maker);
      await listening(makers, async () => makePool(makers, pool, league));
      const link = await openMembers(makers);
      await showing(helpers, async () => join(helpers, helper, link));
      await showing(guests, async () => join(guests, guest, link));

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
    expect(Object.keys(speeds)).toEqual(['/p/[pool]/members']);
  });
});
