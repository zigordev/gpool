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
const ada = personOf('Ada Lovelace', 'ada');

let db: pg.Client | undefined;
let browser: Browser | undefined;

beforeAll(async () => {
  db = await openDatabase();
  await signUp(db, ada);
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  if (db !== undefined) {
    await forget(db, ada);
    await db.end();
  }
});

describe('the journey', () => {
  it('signs in, opens the account and signs out, and each page keeps within the speed budget', async () => {
    const context = await (browser as Browser).newContext({ locale: 'en' });
    await context.addInitScript(watchSpeed);
    const page = await context.newPage();
    const speeds: Record<string, Speed> = {};
    try {
      await showing(page, async () => {
        await page.goto(new URL('/sign-in', site).href);
        await fillSignIn(page, ada);
        speeds['/sign-in'] = await speedOf(page);
        await sendSignIn(page);

        await page.getByRole('heading', { level: 1, name: t('pools.title') }).waitFor();
        const menu = page.getByRole('button', { name: t('accountMenu.label', { name: ada.name }) });
        const signOut = page.getByRole('menuitem', { name: t('account.signOut') });
        await menu.click();
        await page.getByRole('menuitem', { name: t('accountMenu.settings') }).click();
        await page.getByRole('heading', { level: 1, name: t('account.title') }).waitFor();
        await page.getByText(t('account.who', { name: ada.name, email: ada.email })).waitFor();
        await signOut.waitFor({ state: 'hidden' });
        await menu.click();
        await signOut.waitFor();
        expect(await page.getByRole('menuitem', { name: t('accountMenu.data') }).count()).toBe(0);
        await page.keyboard.press('Escape');
        await signOut.waitFor({ state: 'hidden' });
        speeds['/account'] = await speedOf(page);
        await menu.click();
        await signOut.click();
        await page.waitForURL(new URL('/', site).href);
        await page.getByRole('heading', { level: 1, name: t('front.title') }).waitFor();
        speeds['/'] = await speedOf(page);

        await page.goto(new URL('/account', site).href);
        expect(new URL(page.url()).pathname).toBe('/sign-in');
      });
    } finally {
      await context.close();
    }

    expectWithinBudget(speeds);
    expect(Object.keys(speeds)).toEqual(['/sign-in', '/account', '/']);
  });
});
