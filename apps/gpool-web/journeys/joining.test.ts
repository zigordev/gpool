import type pg from 'pg';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { textsIn } from '../test/texts.ts';
import { addLeague, forgetLeague, makePool } from './pools.ts';
import {
  expectWithinBudget,
  fillSignIn,
  forget,
  openDatabase,
  type Person,
  personOf,
  type Speed,
  sendSignIn,
  sendSignUp,
  showing,
  signUp,
  site,
  speedOf,
  watchSpeed,
} from './support.ts';

const t = textsIn('en');
const host = personOf('Hedy Host', 'hedy');
const guest = personOf('Gina Guest', 'gina');
const asker = personOf('Walter Waits', 'walter');
const league = 'Journey Premier League';
const pool = 'The neighbours';

let db: pg.Client | undefined;
let browser: Browser | undefined;

async function pageOf(): Promise<Page> {
  const context = await (browser as Browser).newContext({ locale: 'en' });
  await context.addInitScript(watchSpeed);
  return context.newPage();
}

async function signInOn(page: Page, person: Person): Promise<void> {
  await fillSignIn(page, person);
  await sendSignIn(page);
}

async function listening(page: Page, open: () => Promise<unknown>): Promise<void> {
  const live = page.waitForResponse((answer) => answer.url().endsWith('/api/v1/live'));
  await open();
  await live;
}

async function openMembers(page: Page): Promise<URL> {
  const places = page.getByRole('navigation', { name: t('nav.label') });
  await places.getByRole('link', { name: t('nav.members') }).click();
  await page.getByRole('heading', { level: 1, name: t('members.title') }).waitFor();
  const link = await page.getByRole('textbox', { name: t('members.link') }).inputValue();
  return new URL(link.slice(link.indexOf('/')), site);
}

async function becomeMember(page: Page): Promise<void> {
  const join = t('invitation.join', { pool });
  await page.getByRole('link', { name: join }).click();
  await page.getByRole('textbox', { name: t('signUp.name') }).fill(guest.name);
  await page.getByRole('textbox', { name: t('signUp.email') }).fill(guest.email);
  await page.getByLabel(t('signUp.password')).fill(guest.password);
  await sendSignUp(page);
  await page.getByText(t('signUp.sent')).waitFor();
  await db?.query('UPDATE users SET email_verified = true WHERE email = $1', [guest.email]);

  await page
    .getByRole('main')
    .getByRole('link', { name: t('signUp.signIn') })
    .click();
  await signInOn(page, guest);
  await page.getByRole('button', { name: join }).click();
  await page.getByText(t('history.joined', { name: guest.name })).waitFor();
}

beforeAll(async () => {
  db = await openDatabase();
  await forgetLeague(db, league);
  await addLeague(db, league);
  await forget(db, guest);
  await signUp(db, host);
  await signUp(db, asker);
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  if (db !== undefined) {
    await forgetLeague(db, league);
    for (const person of [host, guest, asker]) {
      await forget(db, person);
    }
    await db.end();
  }
});

describe('the journey of an invite link', () => {
  it('takes a newcomer through the sign-up into the pool, and somebody else in once an admin agrees', async () => {
    const [hosts, guests, askers] = [await pageOf(), await pageOf(), await pageOf()];
    const speeds: Record<string, Speed> = {};
    await showing(hosts, async () => {
      await hosts.goto(new URL('/sign-in', site).href);
      await signInOn(hosts, host);
      await listening(hosts, async () => makePool(hosts, pool, league));
      const link = await openMembers(hosts);

      await showing(guests, async () => {
        await guests.goto(link.href);
        await guests.getByRole('heading', { level: 2, name: pool }).waitFor();
        speeds['/join'] = await speedOf(guests);
        await becomeMember(guests);
      });
      await hosts.getByRole('main').getByText(guest.name).waitFor();

      await hosts.getByRole('button', { name: t('members.afterApproval') }).click();
      await showing(askers, async () => {
        const next = encodeURIComponent(`${link.pathname}${link.search}`);
        await askers.goto(new URL(`/sign-in?next=${next}`, site).href);
        await listening(askers, async () => signInOn(askers, asker));
        await askers.getByRole('button', { name: t('invitation.ask', { pool }) }).click();
        await askers.getByText(t('invitation.asked')).waitFor();
      });

      await hosts.getByRole('main').getByText(asker.name).waitFor();
      await hosts.getByRole('button', { name: t('members.letIn') }).click();
      await hosts.getByText(t('members.isIn', { name: asker.name })).waitFor();
      await showing(askers, async () => {
        const person = asker.name;
        await askers.getByText(t('history.letIn', { name: host.name, person })).waitFor();
        expect(new URL(askers.url()).pathname).toMatch(/^\/p\/[a-z0-9]{8}$/);
      });

      await hosts.getByRole('button', { name: t('members.newLink') }).click();
      await hosts.getByRole('button', { name: t('members.newLinkConfirm') }).click();
      await hosts.getByText(t('members.newLinkReady')).waitFor();
      expect((await fetch(link)).status).toBe(404);
    });

    expectWithinBudget(speeds);
    expect(Object.keys(speeds)).toEqual(['/join']);
  });
});
