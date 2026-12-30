import type pg from 'pg';
import type { Locator, Page } from 'playwright';
import { listening } from '../test/listening.ts';
import { textsIn } from '../test/texts.ts';
import { type Person, signIn, site } from './support.ts';

const t = textsIn('en');

export async function forgetLeague(db: pg.Client, league: string): Promise<void> {
  await db.query(
    `DELETE FROM pools USING seasons, competitions
    WHERE season_id = seasons.id AND competition_id = competitions.id AND name_en = $1`,
    [league]
  );
  await db.query(
    `DELETE FROM matches USING rounds, stages, seasons, competitions
    WHERE round_id = rounds.id AND stage_id = stages.id AND season_id = seasons.id
    AND competition_id = competitions.id AND name_en = $1`,
    [league]
  );
  await db.query(
    'DELETE FROM seasons USING competitions WHERE competition_id = competitions.id AND name_en = $1',
    [league]
  );
  await db.query('DELETE FROM competitions WHERE name_en = $1', [league]);
}

export async function addLeague(db: pg.Client, league: string): Promise<void> {
  await db.query(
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

export interface AddedMatch {
  readonly seasonId: string;
  readonly matchId: string;
}

export async function addMatch(
  db: pg.Client,
  league: string,
  [home, away]: readonly [string, string]
): Promise<AddedMatch> {
  const { rows } = await db.query<AddedMatch>(
    `WITH season AS (
      SELECT seasons.id FROM seasons JOIN competitions ON competitions.id = competition_id
      WHERE competitions.name_en = $1
    ), home AS (
      INSERT INTO teams (season_id, name_en, name_es) SELECT id, $2, $2 FROM season RETURNING id
    ), away AS (
      INSERT INTO teams (season_id, name_en, name_es) SELECT id, $3, $3 FROM season RETURNING id
    )
    INSERT INTO matches (round_id, home_team_id, away_team_id, kick_off)
    SELECT rounds.id, home.id, away.id, now() + interval '3 hours'
    FROM season JOIN stages ON season_id = season.id JOIN rounds ON stage_id = stages.id, home, away
    RETURNING id AS "matchId", (SELECT id FROM season) AS "seasonId"`,
    [league, home, away]
  );
  return rows[0] as AddedMatch;
}

export async function startMatch(db: pg.Client, matchId: string): Promise<void> {
  await db.query("UPDATE matches SET kick_off = now() - interval '3 hours' WHERE id = $1", [
    matchId,
  ]);
}

export async function makePool(
  page: Page,
  pool: string,
  league: string,
  ruleSet = t('rules.classic')
): Promise<void> {
  const season = `${league} 2028-29`;
  await page.getByRole('link', { name: t('pools.make') }).click();
  await page.getByRole('textbox', { name: t('poolForm.name') }).fill(pool);
  await page.getByRole('radio', { name: season }).check();
  await page.getByRole('radio', { name: ruleSet }).check();
  await page.getByRole('button', { name: t('poolForm.make') }).click();
  await page.getByRole('heading', { level: 1, name: t('nav.pool'), exact: true }).waitFor();
  await page.getByText(`${pool} · ${season}`).waitFor();
  await page.getByRole('heading', { name: t('pools.members', { count: 1 }) }).waitFor();
}

export function placeIn(page: Page, name: string, description?: string): Locator {
  const places = page.getByRole('navigation', { name: t('nav.label') });
  return places.getByRole('link', { name, description });
}

export async function openPlace(page: Page, name: string): Promise<void> {
  await placeIn(page, name).click();
  await page.getByRole('heading', { level: 1, name, exact: true }).waitFor();
}

export async function openMembers(page: Page): Promise<URL> {
  await openPlace(page, t('nav.members'));
  const link = await page.getByRole('textbox', { name: t('members.link') }).inputValue();
  return new URL(link.slice(link.indexOf('/')), site);
}

export async function landInPool(page: Page): Promise<void> {
  await page.waitForURL((url) => /^\/p\/[a-z0-9]{8}\/matches$/.test(url.pathname));
  await page.getByRole('heading', { level: 1, name: t('nav.matches') }).waitFor();
}

export async function joinPool(page: Page, person: Person, pool: string, link: URL): Promise<void> {
  const next = encodeURIComponent(`${link.pathname}${link.search}`);
  await page.goto(new URL(`/sign-in?next=${next}`, site).href);
  await signIn(page, person);
  await page.getByRole('button', { name: t('invitation.join', { pool }) }).click();
  await listening(page, async () => landInPool(page));
}
