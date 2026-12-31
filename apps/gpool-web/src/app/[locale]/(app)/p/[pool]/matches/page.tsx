import { EmptyState, Icon, PageSection, Tile, Tiles } from '@zigordev/ui';
import { getFormatter, getTimeZone, getTranslations } from 'next-intl/server';
import { dayNames } from '../../../../../../lib/day-names.ts';
import { matchDays } from '../../../../../../lib/match-days.ts';
import { nextLockIn } from '../../../../../../lib/pool-matches.ts';
import type { PoolRound, Standings } from '../../../../../../lib/pools.ts';
import { requirePool, roundOf, roundsOf, standingsOf } from '../../../../../../lib/pools-api.ts';
import {
  chooseRound,
  matchesPage,
  pathAt,
  pathTo,
  picksPage,
  placeIn,
} from '../../../../../../lib/round-choice.ts';
import { roundNames } from '../../../../../../lib/round-names.ts';
import page from '../../../layout.module.css';
import { LockWatch } from '../lock-watch.client.tsx';
import { poolHeader } from '../pool-header.tsx';
import { RoundArrows } from '../round-arrows.tsx';
import { MatchCard } from './match-card.tsx';
import styles from './matches.module.css';
import { missingPicks } from './missing-picks.tsx';

export const dynamic = 'force-dynamic';

interface MatchesProps {
  readonly params: Promise<{ readonly pool: string }>;
  readonly searchParams: Promise<{ readonly round?: string | string[] }>;
}

function hasMissingPicks(round: PoolRound | undefined): boolean {
  return round !== undefined && round.missingPicks > 0;
}

async function placeOf({ members, latestRound }: Standings): Promise<string> {
  const t = await getTranslations('matches');
  const position = members.find(({ you }) => you)?.position;
  return latestRound === null || position === undefined
    ? '–'
    : t('placeOf', { place: position, count: members.length });
}

async function noMatches() {
  const t = await getTranslations('matches');
  return (
    <EmptyState
      icon={<Icon name="calendar-days" />}
      title={t('emptyTitle')}
      description={t('emptyText')}
    />
  );
}

export default async function Matches({ params, searchParams }: MatchesProps) {
  const place = placeIn((await searchParams).round);
  const pool = await requirePool((await params).pool, pathAt(matchesPage, place));
  const { shortId } = pool;
  const rounds = await roundsOf(pool.id);
  const { round, before, after } = chooseRound(matchesPage, { shortId, rounds }, place);
  const nav = await getTranslations('nav');
  const header = await poolHeader(pool, nav('matches'));
  if (round === undefined) {
    return (
      <>
        {header}
        {await noMatches()}
      </>
    );
  }
  const current = rounds.find((one) => one.current);
  const asked = [place === undefined ? current : undefined, round].find(hasMissingPicks);
  const [shown, other, standings] = await Promise.all([
    roundOf(pool.id, round.id),
    asked === undefined || asked === round ? undefined : roundOf(pool.id, asked.id),
    standingsOf(pool.id),
  ]);
  const { asOf, matches } = shown;
  const nameOf = await roundNames();
  const t = await getTranslations('matches');
  const ranking = await getTranslations('standings');
  const format = await getFormatter();
  const dayName = await dayNames(asOf);
  const played = matches.some(({ result }) => result !== null);
  const points = matches.reduce((sum, { earned }) => sum + (earned?.points ?? 0), 0);
  const picksOf = (one: PoolRound) => pathTo(picksPage, { shortId, rounds }, one);
  return (
    <>
      {header}
      <LockWatch asOf={asOf} next={nextLockIn([...matches, ...(other?.matches ?? [])])} />
      <PageSection
        title={nameOf(round)}
        end={<RoundArrows before={before} after={after} nameOf={nameOf} />}
      >
        {played ? (
          <p className={`${page.hint} ${styles.phones}`}>{t('gained', { points })}</p>
        ) : null}
        {matches.some(({ open }) => open) ? <p className={page.hint}>{t('how')}</p> : null}
      </PageSection>
      <Tiles className={`${page.wide} ${styles.computers}`}>
        <Tile
          label={ranking('thisRound')}
          value={played ? format.number(points, { signDisplay: 'exceptZero' }) : '–'}
        />
        <Tile label={ranking('place')} value={await placeOf(standings)} />
        <Tile label={t('missing')} value={format.number(pool.missingPicks)} />
      </Tiles>
      {asked === undefined
        ? null
        : await missingPicks(
            other ?? shown,
            picksOf(asked),
            other === undefined ? undefined : nameOf(other)
          )}
      {matches.length === 0 ? await noMatches() : null}
      {matchDays(matches, await getTimeZone()).map((ofDay) => {
        const { title } = dayName(ofDay[0].kickOff);
        return (
          <PageSection key={title} title={title} variant="label">
            <div className={styles.cards}>
              {ofDay.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  shortId={shortId}
                  picksPath={picksOf(round)}
                />
              ))}
            </div>
          </PageSection>
        );
      })}
    </>
  );
}
