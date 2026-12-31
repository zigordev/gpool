'use client';

import { PageSection, Pill } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  type PickEntry,
  type PickTarget,
  pickKey,
  type ShownPick,
  shownPick,
} from '../../../../../../lib/picks.ts';
import page from '../../../layout.module.css';
import { usePickSaving } from '../pick-saver.client.tsx';
import { RoundPager, type RoundPagerProps } from '../round-pager.tsx';
import { NothingToPick } from './nothing-to-pick.tsx';
import { type MatchToPick, PickCard } from './pick-card.client.tsx';

export interface DayOfPicks {
  readonly name: string;
  readonly matches: readonly MatchToPick[];
}

interface PicksOfRound {
  readonly asOf: string;
  readonly days: readonly DayOfPicks[];
}

export interface PicksPagerProps extends PicksOfRound, Omit<RoundPagerProps, 'detail'> {}

export interface PickListProps extends PicksOfRound {
  readonly locks: string | null;
  readonly lockedAt: string | undefined;
}

function useSeenOpen(matches: readonly MatchToPick[]): ReadonlySet<string> {
  const [seen, see] = useState<ReadonlySet<string>>(new Set());
  const fresh = matches.filter(({ id, open }) => open && !seen.has(id));
  if (fresh.length > 0) {
    see(new Set([...seen, ...fresh.map(({ id }) => id)]));
  }
  return seen;
}

function targetOf({ id, home, away }: MatchToPick): PickTarget {
  return {
    matchId: id,
    homeTeamId: home.id,
    awayTeamId: away.id,
    title: `${home.name} – ${away.name}`,
  };
}

function useShownPicks(asOf: string): (match: MatchToPick) => ShownPick {
  const { entries } = usePickSaving();
  return (match) => {
    const entry: PickEntry | undefined = entries.get(pickKey(targetOf(match)));
    return shownPick({ asOf, pick: match.pick }, entry);
  };
}

export function PicksPager({ asOf, days, ...round }: PicksPagerProps) {
  const t = useTranslations('picks');
  const shownFor = useShownPicks(asOf);
  const open = days.flatMap(({ matches }) => matches).filter((match) => match.open);
  const missing = open.filter((match) => !shownFor(match).made).length;
  const summary =
    missing === 0 ? (
      <Pill tone="success">{t('complete')}</Pill>
    ) : (
      <Pill tone="warning">{t('missing', { count: missing })}</Pill>
    );
  return <RoundPager {...round} detail={open.length === 0 ? null : summary} />;
}

export function PickList({ locks, lockedAt, asOf, days }: PickListProps) {
  const t = useTranslations('picks');
  const { put } = usePickSaving();
  const shownFor = useShownPicks(asOf);
  const seen = useSeenOpen(days.flatMap(({ matches }) => matches));
  const shownDays = days
    .map((day) => ({
      ...day,
      matches: day.matches.filter((match) => match.open || seen.has(match.id)),
    }))
    .filter((day) => day.matches.length > 0);
  return (
    <>
      {shownDays.length === 0 ? <NothingToPick lockedAt={lockedAt} /> : null}
      {locks === null ? null : (
        <p className={page.hint}>
          {locks} {t('how')}
        </p>
      )}
      {shownDays.map((day) => (
        <PageSection key={day.name} title={day.name} variant="label">
          {day.matches.map((match) => {
            const target = targetOf(match);
            return (
              <PickCard
                key={pickKey(target)}
                match={match}
                title={target.title}
                shown={shownFor(match)}
                onChange={(goals) => put(target, goals)}
              />
            );
          })}
        </PageSection>
      ))}
    </>
  );
}
