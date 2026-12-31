import { Avatar, EmptyState, Icon, LinkButton, PageHeader, Pill } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../../../../../i18n/navigation.ts';
import { Link } from '../../../../../../../lib/link.ts';
import { momentNames } from '../../../../../../../lib/moment-names.ts';
import { nextTurnIn, stateOf } from '../../../../../../../lib/pool-matches.ts';
import {
  memberPath,
  type Pool,
  type PoolMember,
  type PoolRound,
  poolPath,
  type Standing,
} from '../../../../../../../lib/pools.ts';
import {
  memberOf,
  requirePool,
  roundOf,
  roundsOf,
  rulesOf,
  standingsOf,
} from '../../../../../../../lib/pools-api.ts';
import {
  chooseRound,
  pathAt,
  pathsAround,
  placeIn,
  type RoundChoice,
  standingPage,
} from '../../../../../../../lib/round-choice.ts';
import { roundNames } from '../../../../../../../lib/round-names.ts';
import { crumbs } from '../../../../crumbs.tsx';
import page from '../../../../layout.module.css';
import { LockWatch } from '../../lock-watch.client.tsx';
import { Joined } from '../../members/people.tsx';
import { PoolTitle } from '../../pool-title.tsx';
import { RoundPager } from '../../round-pager.tsx';
import styles from '../standings.module.css';
import { MatchScores } from './match-scores.tsx';
import { MemberPicks } from './member-picks.tsx';

export const dynamic = 'force-dynamic';

type Person = PoolMember & Standing;

interface MemberStandingProps {
  readonly params: Promise<{ readonly pool: string; readonly memberId: string }>;
  readonly searchParams: Promise<{ readonly round?: string | string[] }>;
}

async function headerOf(pool: Pool, person: Person, count: number | null, round?: string) {
  const { shortId, role } = pool;
  const nav = await getTranslations('nav');
  const people = await getTranslations('members');
  const pools = await getTranslations('pools');
  const t = await getTranslations('standings');
  const { id, name, you, position: place, points, joinedAt } = person;
  const who = you ? people('you', { name }) : name;
  return (
    <>
      <PoolTitle pool={pool} names={[who, round, nav('standings')]} />
      <PageHeader
        breadcrumbs={
          await crumbs([{ href: poolPath(shortId, '/standings'), label: nav('standings') }], who)
        }
        title={
          <span className={styles.who}>
            <Avatar name={name} size="lg" />
            {who}
          </span>
        }
        status={person.role === 'admin' ? <Pill tone="neutral">{pools('admin')}</Pill> : null}
        description={
          <>
            {count === null ? t('emptyTitle') : t('summary', { place, count, points })}
            {' · '}
            <Joined at={joinedAt} />
          </>
        }
        end={
          role === 'admin' ? (
            <LinkButton
              render={<Link href={memberPath(shortId, id)} />}
              variant="outline"
              tone="neutral"
              size="sm"
              aria-label={t('manage', { name })}
            >
              {nav('manage')}
            </LinkButton>
          ) : null
        }
      />
    </>
  );
}

async function noMatches() {
  const t = await getTranslations('matches');
  return <EmptyState icon={<Icon name="calendar-days" />} title={t('emptyTitle')} />;
}

async function picksOf(
  { id, you }: Person,
  pool: Pool,
  round: PoolRound,
  around: Pick<RoundChoice, 'before' | 'after'>
) {
  const { asOf, matches } = await roundOf(pool.id, round.id, id);
  const nameOf = await roundNames();
  const t = await getTranslations('matches');
  const standings = await getTranslations('standings');
  const points = matches.reduce((sum, { earned }) => sum + (earned?.points ?? 0), 0);
  const played = matches.some(({ result }) => result !== null);
  const hides = !you && matches.some((match) => stateOf(match, asOf) === 'open');
  return (
    <div className={`${page.column} ${page.wide}`}>
      <LockWatch asOf={asOf} next={nextTurnIn(matches, asOf)} />
      <RoundPager
        name={nameOf(round)}
        detail={played ? t('gained', { points }) : null}
        {...pathsAround(around, nameOf)}
      />
      {matches.length === 0 ? (
        await noMatches()
      ) : (
        <MemberPicks
          matches={matches}
          asOf={asOf}
          you={you}
          shortId={pool.shortId}
          nameOf={await momentNames(asOf)}
        />
      )}
      {hides ? <p className={page.hint}>{standings('hiddenNote')}</p> : null}
    </div>
  );
}

export default async function MemberStanding({ params, searchParams }: MemberStandingProps) {
  const { pool: address, memberId } = await params;
  const place = placeIn((await searchParams).round);
  const here = pathAt(standingPage(encodeURIComponent(memberId)), place);
  const pool = await requirePool(address, here);
  const { shortId } = pool;
  const [member, { members, latestRound }, rules, rounds] = await Promise.all([
    memberOf(pool.id, memberId),
    standingsOf(pool.id),
    rulesOf(pool.id),
    roundsOf(pool.id),
  ]);
  const standing = members.find(({ id }) => id === member?.id);
  if (member === undefined || standing === undefined) {
    return redirect({ href: poolPath(shortId, '/standings'), locale: await getLocale() });
  }
  const person = { ...member, ...standing };
  const { round, named, ...around } = chooseRound(
    standingPage(member.id),
    { shortId, rounds },
    place
  );
  const nameOf = await roundNames();
  const count = latestRound === null ? null : members.length;
  return (
    <>
      {await headerOf(pool, person, count, named && nameOf(named))}
      {latestRound === null ? null : <MatchScores rules={rules} matchScores={person.matchScores} />}
      {round === undefined ? await noMatches() : await picksOf(person, pool, round, around)}
    </>
  );
}
