import { Card, EmptyState, Icon, List, PageSection, Tile, Tiles } from '@zigordev/ui';
import { getFormatter, getTimeZone, getTranslations } from 'next-intl/server';
import { matchDays } from '../../../../../../lib/match-days.ts';
import { momentNames } from '../../../../../../lib/moment-names.ts';
import { gainsIn, nextTurnIn } from '../../../../../../lib/pool-matches.ts';
import type { PoolRound, Standings } from '../../../../../../lib/pools.ts';
import { requirePool, roundOf, roundsOf, standingsOf } from '../../../../../../lib/pools-api.ts';
import {
  chooseRound,
  duePicks,
  matchesPage,
  pathAt,
  pathsAround,
  pathTo,
  picksPage,
  placeIn,
} from '../../../../../../lib/round-choice.ts';
import { roundNames } from '../../../../../../lib/round-names.ts';
import page from '../../../layout.module.css';
import { BracketRow } from '../bracket-row.tsx';
import { EditLink } from '../edit-link.tsx';
import { lockLine } from '../lock-line.ts';
import { LockWatch } from '../lock-watch.client.tsx';
import { poolHeader } from '../pool-header.tsx';
import { RoundPager } from '../round-pager.tsx';
import { MatchCard } from './match-card.tsx';
import styles from './matches.module.css';
import { missingPicks } from './missing-picks.tsx';

export const dynamic = 'force-dynamic';

interface MatchesProps {
  readonly params: Promise<{ readonly pool: string }>;
  readonly searchParams: Promise<{ readonly round?: string | string[] }>;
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
  const { round, named, ...around } = chooseRound(matchesPage, { shortId, rounds }, place);
  const nameOf = await roundNames();
  const nav = await getTranslations('nav');
  const header = await poolHeader(pool, nav('matches'), named && nameOf(named));
  if (round === undefined) {
    return (
      <>
        {header}
        {await noMatches()}
      </>
    );
  }
  const due = place === undefined ? duePicks(rounds) : [];
  const asked = due.length > 0 ? due : [round];
  const [shown, askedDetails, standings] = await Promise.all([
    roundOf(pool.id, round.id),
    Promise.all(asked.map(({ id }) => roundOf(pool.id, id))),
    standingsOf(pool.id),
  ]);
  const { asOf, matches } = shown;
  const watched = [shown, ...askedDetails].flatMap((one) => one.matches);
  const t = await getTranslations('matches');
  const ranking = await getTranslations('standings');
  const format = await getFormatter();
  const momentName = await momentNames(asOf);
  const { counted, points } = gainsIn(shown);
  const locks = await lockLine(shown);
  const pathOf = (one: PoolRound) => pathTo(picksPage, { shortId, rounds }, one);
  return (
    <>
      {header}
      <LockWatch asOf={asOf} next={nextTurnIn(watched, asOf)} />
      <RoundPager
        name={nameOf(round)}
        detail={counted ? <span className={styles.phones}>{t('gained', { points })}</span> : null}
        {...pathsAround(around, nameOf)}
      />
      <Tiles className={`${page.wide} ${styles.computers}`}>
        <Tile
          label={ranking('thisRound')}
          value={counted ? format.number(points, { signDisplay: 'exceptZero' }) : '–'}
        />
        <Tile label={ranking('place')} value={await placeOf(standings)} />
        <Tile label={t('missing')} value={format.number(pool.missingPicks)} />
      </Tiles>
      {
        await missingPicks(askedDetails, {
          pathOf,
          nameOf: asked.some((one) => one !== round) ? nameOf : null,
        })
      }
      {locks === null ? null : (
        <div className={styles.locks}>
          <p className={page.hint}>{locks}</p>
          {pool.role === 'admin' ? <EditLink shortId={shortId} what="locks" /> : null}
        </div>
      )}
      {shown.bracket.length === 0 ? null : (
        <Card className={page.wide}>
          <List>
            <BracketRow round={shown} />
          </List>
        </Card>
      )}
      {matches.length === 0 ? await noMatches() : null}
      {matchDays(matches, await getTimeZone()).map((ofDay) => {
        const { title } = momentName(ofDay[0].kickOff);
        return (
          <PageSection key={title} title={title} variant="label">
            <div className={styles.cards}>
              {ofDay.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  asOf={asOf}
                  shortId={shortId}
                  picksPath={pathOf(round)}
                />
              ))}
            </div>
          </PageSection>
        );
      })}
    </>
  );
}
