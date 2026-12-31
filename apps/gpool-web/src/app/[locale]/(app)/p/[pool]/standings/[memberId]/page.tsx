import { Avatar, EmptyState, Icon, LinkButton, PageHeader, PageSection, Pill } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../../../../../i18n/navigation.ts';
import { Link } from '../../../../../../../lib/link.ts';
import { momentNames } from '../../../../../../../lib/moment-names.ts';
import { nextTurnIn, stateOf } from '../../../../../../../lib/pool-matches.ts';
import {
  memberPath,
  type Pool,
  type PoolMember,
  type PoolRoundDetail,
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
  placeIn,
  standingPage,
} from '../../../../../../../lib/round-choice.ts';
import { roundNames } from '../../../../../../../lib/round-names.ts';
import { crumbs } from '../../../../crumbs.tsx';
import page from '../../../../layout.module.css';
import { LockWatch } from '../../lock-watch.client.tsx';
import { Joined } from '../../members/people.tsx';
import { RoundArrows } from '../../round-arrows.tsx';
import styles from '../standings.module.css';
import { MatchScores } from './match-scores.tsx';
import { MemberPicks } from './member-picks.tsx';

export const dynamic = 'force-dynamic';

type Person = PoolMember & Standing;

interface MemberStandingProps {
  readonly params: Promise<{ readonly pool: string; readonly memberId: string }>;
  readonly searchParams: Promise<{ readonly round?: string | string[] }>;
}

async function headerOf({ shortId, role }: Pool, person: Person, count: number | null) {
  const nav = await getTranslations('nav');
  const people = await getTranslations('members');
  const pools = await getTranslations('pools');
  const t = await getTranslations('standings');
  const { id, name, you, position: place, points, joinedAt } = person;
  const who = you ? people('you', { name }) : name;
  return (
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
  );
}

async function picksIn({ asOf, matches }: PoolRoundDetail, { you }: Person, { shortId }: Pool) {
  const t = await getTranslations('matches');
  const standings = await getTranslations('standings');
  if (matches.length === 0) {
    return <EmptyState icon={<Icon name="calendar-days" />} title={t('emptyTitle')} />;
  }
  const points = matches.reduce((sum, { earned }) => sum + (earned?.points ?? 0), 0);
  const hides = !you && matches.some((match) => stateOf(match, asOf) === 'open');
  return (
    <>
      <LockWatch asOf={asOf} next={nextTurnIn(matches, asOf)} />
      {matches.some(({ result }) => result !== null) ? (
        <p className={page.hint}>{t('gained', { points })}</p>
      ) : null}
      <MemberPicks
        matches={matches}
        asOf={asOf}
        you={you}
        shortId={shortId}
        nameOf={await momentNames(asOf)}
      />
      {hides ? <p className={page.hint}>{standings('hiddenNote')}</p> : null}
    </>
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
  const { round, before, after } = chooseRound(standingPage(member.id), { shortId, rounds }, place);
  const nameOf = await roundNames();
  const t = await getTranslations('matches');
  return (
    <>
      {await headerOf(pool, person, latestRound === null ? null : members.length)}
      {latestRound === null ? null : <MatchScores rules={rules} matchScores={person.matchScores} />}
      {round === undefined ? (
        <EmptyState icon={<Icon name="calendar-days" />} title={t('emptyTitle')} />
      ) : (
        <PageSection
          className={page.wide}
          title={nameOf(round)}
          end={<RoundArrows before={before} after={after} nameOf={nameOf} />}
        >
          {await picksIn(await roundOf(pool.id, round.id, member.id), person, pool)}
        </PageSection>
      )}
    </>
  );
}
