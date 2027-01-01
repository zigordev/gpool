import type pg from 'pg';
import type { Locator, Page } from 'playwright';
import { listening } from '../test/listening.ts';
import { textsIn } from '../test/texts.ts';
import { type Person, type Speed, signIn, site, speedOf } from './support.ts';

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

export async function addCup(db: pg.Client, cup: string): Promise<AddedMatch> {
  await db.query(
    `WITH competition AS (
      INSERT INTO competitions (name_en, name_es) VALUES ($1, 'Copa del Viaje') RETURNING id
    ), season AS (
      INSERT INTO seasons (competition_id, name, team_count)
      SELECT id, '2028-29', 8 FROM competition RETURNING id
    ), stage AS (
      INSERT INTO stages (season_id, position, kind)
      SELECT season.id, plan.position, plan.kind
      FROM season, (VALUES (1, 'table'), (2, 'knockout')) AS plan (position, kind)
      RETURNING id, kind
    ), round AS (
      INSERT INTO rounds (stage_id, position, kind, match_count)
      SELECT stage.id, plan.position, plan.kind, plan.matches
      FROM stage JOIN (VALUES
        ('table', 1, 'matchday', 4), ('knockout', 1, 'semi_finals', 2), ('knockout', 2, 'final', 1)
      ) AS plan (stage, position, kind, matches) ON plan.stage = stage.kind
    ), team_group AS (
      INSERT INTO groups (stage_id, position, name, team_count)
      SELECT stage.id, plan.position, plan.name, 4
      FROM stage, (VALUES (1, 'A'), (2, 'B')) AS plan (position, name)
      WHERE stage.kind = 'table' RETURNING id, name
    )
    INSERT INTO teams (season_id, group_id, name_en, name_es)
    SELECT season.id, team_group.id, plan.name, plan.name
    FROM season, team_group JOIN (VALUES
      ('A', 'Spain'), ('A', 'Croatia'), ('A', 'Italy'), ('A', 'Albania'),
      ('B', 'Germany'), ('B', 'Poland'), ('B', 'Austria'), ('B', 'Norway')
    ) AS plan (team_group, name) ON plan.team_group = team_group.name`,
    [cup]
  );
  const { rows } = await db.query<AddedMatch>(
    `WITH round AS (
      SELECT rounds.id, rounds.kind, season_id FROM rounds
      JOIN stages ON stages.id = stage_id JOIN seasons ON seasons.id = season_id
      JOIN competitions ON competitions.id = competition_id WHERE competitions.name_en = $1
    ), added AS (
      INSERT INTO matches
        (round_id, home_team_id, away_team_id, number, home_origin, away_origin, kick_off)
      SELECT round.id, home.id, away.id, plan.number, plan.home_origin, plan.away_origin,
        now() + make_interval(hours => plan.hours)
      FROM round JOIN (VALUES
        ('matchday', 'Spain', 'Croatia', 1, NULL, NULL, 3),
        ('semi_finals', NULL, NULL, 13, '1A', '2B', 200),
        ('semi_finals', NULL, NULL, 14, '1B', '2A', 224),
        ('final', NULL, NULL, 15, 'W13', 'W14', 300)
      ) AS plan (round, home, away, number, home_origin, away_origin, hours)
        ON plan.round = round.kind
      LEFT JOIN teams home ON home.season_id = round.season_id AND home.name_en = plan.home
      LEFT JOIN teams away ON away.season_id = round.season_id AND away.name_en = plan.away
      RETURNING id, round_id
    )
    SELECT added.id AS "matchId", season_id AS "seasonId"
    FROM added JOIN round ON round.id = round_id WHERE round.kind = 'matchday'`,
    [cup]
  );
  return rows[0] as AddedMatch;
}

export async function startMatch(db: pg.Client, matchId: string): Promise<void> {
  await db.query("UPDATE matches SET kick_off = now() - interval '3 hours' WHERE id = $1", [
    matchId,
  ]);
}

export async function playCup(db: pg.Client, seasonId: string): Promise<void> {
  await db.query(
    `WITH played AS (
      UPDATE matches
      SET home_team_id = home.id, away_team_id = away.id,
        kick_off = now() - make_interval(hours => plan.hours)
      FROM (VALUES
        (13, 'Croatia', 'Poland', 9, 1, 0),
        (14, 'Germany', 'Spain', 6, 1, 2),
        (15, 'Croatia', 'Spain', 3, 0, 1)
      ) AS plan (number, home, away, hours, home_goals, away_goals)
      JOIN teams home ON home.season_id = $1 AND home.name_en = plan.home
      JOIN teams away ON away.season_id = $1 AND away.name_en = plan.away
      WHERE matches.number = plan.number AND round_id IN (
        SELECT rounds.id FROM rounds JOIN stages ON stages.id = stage_id WHERE season_id = $1
      )
      RETURNING matches.id, plan.home_goals, plan.away_goals
    )
    INSERT INTO results (match_id, home_goals, away_goals)
    SELECT id, home_goals, away_goals FROM played`,
    [seasonId]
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

export function placeIn(page: Page, name: string, description?: string): Locator {
  const places = page.getByRole('navigation', { name: t('nav.label') });
  return places.getByRole('link', { name, description });
}

export async function openPlace(page: Page, name: string, title = name): Promise<void> {
  await placeIn(page, name).click();
  await page.getByRole('heading', { level: 1, name: title, exact: true }).waitFor();
}

export async function savePoints(page: Page, enter: () => Promise<void>): Promise<Speed> {
  await openPlace(page, t('nav.scoring'), t('scoring.title'));
  await listening(page, async () => page.reload());
  await enter();
  const speed = await speedOf(page);
  await page.getByRole('button', { name: t('scoring.save') }).click();
  await page.getByRole('heading', { level: 1, name: t('rules.title') }).waitFor();
  return speed;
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
