import { Icon, LinkButton } from '@zigordev/ui';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';
import { Link } from '../../../../../../lib/link.ts';
import { matchDays } from '../../../../../../lib/match-days.ts';
import { momentNames } from '../../../../../../lib/moment-names.ts';
import { nextLockIn } from '../../../../../../lib/pool-matches.ts';
import {
  type Pool,
  type PoolRound,
  type PoolRoundDetail,
  playsBracket,
} from '../../../../../../lib/pools.ts';
import {
  bracketPicksOf,
  requirePool,
  roundOf,
  roundsOf,
  rulesOf,
} from '../../../../../../lib/pools-api.ts';
import {
  chooseRound,
  duePicks,
  pathAt,
  pathsAround,
  pathTo,
  picksPage,
  placeIn,
} from '../../../../../../lib/round-choice.ts';
import { roundNames } from '../../../../../../lib/round-names.ts';
import page from '../../../layout.module.css';
import { lockLine } from '../lock-line.ts';
import { LockWatch } from '../lock-watch.client.tsx';
import { missingPicks } from '../matches/missing-picks.tsx';
import { poolHeader } from '../pool-header.tsx';
import { RulesCard } from '../rules-card.tsx';
import { bracketCard } from './bracket/bracket-card.tsx';
import { NothingToPick } from './nothing-to-pick.tsx';
import { type DayOfPicks, PickList, PicksPager } from './pick-list.client.tsx';

export const dynamic = 'force-dynamic';

interface PicksProps {
  readonly params: Promise<{ readonly pool: string }>;
  readonly searchParams: Promise<{ readonly round?: string | string[] }>;
}

async function daysToPick({ asOf, matches }: PoolRoundDetail): Promise<DayOfPicks[]> {
  const locale = await getLocale();
  const timeZone = await getTimeZone();
  const momentName = await momentNames(asOf);
  const known = matches.flatMap(({ homeTeam, awayTeam, ...match }) =>
    homeTeam === null || awayTeam === null ? [] : [{ ...match, homeTeam, awayTeam }]
  );
  return matchDays(known, timeZone).map((ofDay) => ({
    name: momentName(ofDay[0].kickOff).title,
    matches: ofDay.map((match) => ({
      id: match.id,
      time: momentName(match.kickOff).time,
      locksAt: match.locksAt,
      open: match.open,
      pick: match.pick,
      home: { id: match.homeTeam.id, name: match.homeTeam.names[locale] },
      away: { id: match.awayTeam.id, name: match.awayTeam.names[locale] },
    })),
  }));
}

function allLockedAt(
  { picksLock }: Pick<Pool, 'picksLock'>,
  rounds: readonly PoolRound[]
): string | undefined {
  return picksLock.at === 'date' &&
    Date.parse(picksLock.date) <= Date.now() &&
    rounds.every(({ openMatches }) => openMatches === 0)
    ? picksLock.date
    : undefined;
}

export default async function Picks({ params, searchParams }: PicksProps) {
  const place = placeIn((await searchParams).round);
  const pool = await requirePool((await params).pool, pathAt(picksPage, place));
  const [rounds, rules, bracket] = await Promise.all([
    roundsOf(pool.id),
    rulesOf(pool.id),
    playsBracket(pool) ? bracketPicksOf(pool.id) : undefined,
  ]);
  const { shortId } = pool;
  const { round, named, ...around } = chooseRound(picksPage, { shortId, rounds }, place);
  const others = duePicks(rounds).filter((one) => one !== round);
  const [shown, otherDetails] = await Promise.all([
    round && roundOf(pool.id, round.id),
    Promise.all(others.map(({ id }) => roundOf(pool.id, id))),
  ]);
  const nameOf = await roundNames();
  const { before, after } = pathsAround(around, nameOf);
  const days = shown === undefined ? [] : await daysToPick(shown);
  const details = shown === undefined ? otherDetails : [shown, ...otherDetails];
  const watched = [...details.flatMap(({ matches }) => matches), ...(bracket ? [bracket] : [])];
  const asOf = bracket?.asOf ?? details[0]?.asOf;
  const lockedAt = allLockedAt(pool, rounds);
  const menu = await getTranslations('nav');
  return (
    <>
      {await poolHeader(pool, menu('picks'), named && nameOf(named))}
      {asOf === undefined ? null : <LockWatch asOf={asOf} next={nextLockIn(watched)} />}
      <div className={page.columns}>
        <div className={page.column}>
          {shown === undefined ? (
            <NothingToPick lockedAt={lockedAt} />
          ) : (
            <>
              <PicksPager
                name={nameOf(shown)}
                before={before}
                after={after}
                asOf={shown.asOf}
                days={days}
              />
              <PickList
                key={shown.id}
                locks={await lockLine(shown)}
                lockedAt={lockedAt}
                asOf={shown.asOf}
                days={days}
              />
            </>
          )}
          {after === undefined ? null : (
            <div className={page.actions}>
              <LinkButton
                render={<Link href={after.path} />}
                variant="outline"
                tone="neutral"
                endIcon={<Icon name="chevron-right" />}
              >
                {after.name}
              </LinkButton>
            </div>
          )}
        </div>
        <div className={page.column}>
          {
            await missingPicks(otherDetails, {
              pathOf: (one) => pathTo(picksPage, { shortId, rounds }, one),
              nameOf,
            })
          }
          {bracket === undefined ? null : await bracketCard(pool, bracket)}
          <RulesCard shortId={shortId} rules={rules} />
        </div>
      </div>
    </>
  );
}
