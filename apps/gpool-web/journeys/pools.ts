import type pg from 'pg';
import type { Page } from 'playwright';
import { textsIn } from '../test/texts.ts';
import { type Person, site } from './support.ts';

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

export interface PlayedMatch {
  readonly seasonId: string;
  readonly matchId: string;
}

export async function addPlayedMatch(
  db: pg.Client,
  league: string,
  [home, away]: readonly [string, string]
): Promise<PlayedMatch> {
  const { rows } = await db.query<PlayedMatch>(
    `WITH season AS (
      SELECT seasons.id FROM seasons JOIN competitions ON competitions.id = competition_id
      WHERE competitions.name_en = $1
    ), home AS (
      INSERT INTO teams (season_id, name_en, name_es) SELECT id, $2, $2 FROM season RETURNING id
    ), away AS (
      INSERT INTO teams (season_id, name_en, name_es) SELECT id, $3, $3 FROM season RETURNING id
    )
    INSERT INTO matches (round_id, home_team_id, away_team_id, kick_off)
    SELECT rounds.id, home.id, away.id, now() - interval '3 hours'
    FROM season JOIN stages ON season_id = season.id JOIN rounds ON stage_id = stages.id, home, away
    RETURNING id AS "matchId", (SELECT id FROM season) AS "seasonId"`,
    [league, home, away]
  );
  return rows[0] as PlayedMatch;
}

export async function pickScore(
  db: pg.Client,
  person: Person,
  matchId: string,
  [home, away]: readonly [number, number]
): Promise<void> {
  await db.query(
    `INSERT INTO score_picks (member_id, match_id, home_goals, away_goals)
    SELECT pool_members.id, $2, $3, $4
    FROM pool_members JOIN users ON users.id = user_id WHERE email = $1`,
    [person.email, matchId, home, away]
  );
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

export async function openMembers(page: Page): Promise<URL> {
  const places = page.getByRole('navigation', { name: t('nav.label') });
  await places.getByRole('link', { name: t('nav.members') }).click();
  await page.getByRole('heading', { level: 1, name: t('members.title') }).waitFor();
  const link = await page.getByRole('textbox', { name: t('members.link') }).inputValue();
  return new URL(link.slice(link.indexOf('/')), site);
}
