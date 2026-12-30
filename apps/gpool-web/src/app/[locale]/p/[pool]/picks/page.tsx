import { Icon, LinkButton } from '@zigordev/ui';
import { getFormatter, getLocale, getTimeZone, getTranslations } from 'next-intl/server';
import { dayFormat, dayWithYear, timeFormat } from '../../../../../lib/kick-offs.ts';
import { Link } from '../../../../../lib/link.ts';
import { chooseRound, daysOf, picksPath, placeIn } from '../../../../../lib/picks.ts';
import type { PoolRoundDetail } from '../../../../../lib/pools.ts';
import { requirePool, roundOf, roundsOf, rulesOf } from '../../../../../lib/pools-api.ts';
import { roundNames } from '../../../../../lib/round-names.ts';
import page from '../../../layout.module.css';
import { poolHeader } from '../pool-header.tsx';
import { RulesCard } from '../rules-card.tsx';
import { NothingToPick } from './nothing-to-pick.tsx';
import { type DayOfPicks, PickList } from './pick-list.client.tsx';

export const dynamic = 'force-dynamic';

interface PicksProps {
  readonly params: Promise<{ readonly pool: string }>;
  readonly searchParams: Promise<{ readonly round?: string | string[] }>;
}

async function daysToPick({ asOf, matches }: PoolRoundDetail): Promise<DayOfPicks[]> {
  const locale = await getLocale();
  const timeZone = await getTimeZone();
  const format = await getFormatter();
  const t = await getTranslations('picks');
  const nearName = { today: t('today'), tomorrow: t('tomorrow') };
  const known = matches.flatMap(({ homeTeam, awayTeam, ...match }) =>
    homeTeam === null || awayTeam === null ? [] : [{ ...match, homeTeam, awayTeam }]
  );
  return daysOf(known, { asOf, timeZone }).map(({ near, thisYear, matches: ofDay }) => {
    const [{ kickOff }] = ofDay;
    const date = format.dateTime(new Date(kickOff), thisYear ? dayFormat : dayWithYear);
    return {
      name:
        near === null ? date.charAt(0).toLocaleUpperCase(locale) + date.slice(1) : nearName[near],
      matches: ofDay.map((match) => ({
        id: match.id,
        time: format.dateTime(new Date(match.kickOff), timeFormat),
        locksAt: match.locksAt,
        open: match.open,
        pick: match.pick,
        home: { id: match.homeTeam.id, name: match.homeTeam.names[locale] },
        away: { id: match.awayTeam.id, name: match.awayTeam.names[locale] },
      })),
    };
  });
}

export default async function Picks({ params, searchParams }: PicksProps) {
  const place = placeIn((await searchParams).round);
  const pool = await requirePool((await params).pool, picksPath(place));
  const [rounds, rules] = await Promise.all([roundsOf(pool.id), rulesOf(pool.id)]);
  const { round, before, after } = chooseRound(rounds, place, pool.shortId);
  const shown = round === undefined ? undefined : await roundOf(pool.id, round.id);
  const nameOf = await roundNames();
  const menu = await getTranslations('nav');
  const t = await getTranslations('picks');
  return (
    <>
      {await poolHeader(pool, menu('picks'))}
      <div className={page.columns}>
        <div className={page.column}>
          {shown === undefined ? (
            <NothingToPick />
          ) : (
            <PickList
              key={shown.id}
              title={nameOf(shown)}
              asOf={shown.asOf}
              days={await daysToPick(shown)}
            />
          )}
          {before === undefined && after === undefined ? null : (
            <nav className={page.actions} aria-label={t('rounds')}>
              {before === undefined ? null : (
                <LinkButton
                  render={<Link href={before.path} />}
                  variant="outline"
                  tone="neutral"
                  startIcon={<Icon name="chevron-left" />}
                >
                  {nameOf(before.round)}
                </LinkButton>
              )}
              {after === undefined ? null : (
                <LinkButton
                  render={<Link href={after.path} />}
                  variant="outline"
                  tone="neutral"
                  endIcon={<Icon name="chevron-right" />}
                >
                  {nameOf(after.round)}
                </LinkButton>
              )}
            </nav>
          )}
        </div>
        <div className={page.column}>
          <RulesCard shortId={pool.shortId} rules={rules} />
        </div>
      </div>
    </>
  );
}
