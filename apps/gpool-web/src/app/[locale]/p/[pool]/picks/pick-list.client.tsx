'use client';

import { PageSection, Pill } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useState } from 'react';
import {
  type PickEntry,
  type PickTarget,
  pickKey,
  type ShownPick,
  shownPick,
} from '../../../../../lib/picks.ts';
import page from '../../../layout.module.css';
import { usePoolRefresh } from '../live-pool.client.tsx';
import { usePickSaving } from '../pick-saver.client.tsx';
import { NothingToPick } from './nothing-to-pick.tsx';
import { type MatchToPick, PickCard } from './pick-card.client.tsx';

export interface DayOfPicks {
  readonly name: string;
  readonly matches: readonly MatchToPick[];
}

export interface PickListProps {
  readonly title: string;
  readonly asOf: string;
  readonly days: readonly DayOfPicks[];
}

const longestWaitMs = 86_400_000;
const spreadMs = 2_000;

function useLockWatch(asOf: string, matches: readonly MatchToPick[]): void {
  const refresh = useEffectEvent(usePoolRefresh());
  const next = matches
    .filter(({ open }) => open)
    .map(({ locksAt }) => locksAt)
    .sort()[0];
  useEffect(() => {
    if (next === undefined) {
      return;
    }
    const wait = Date.parse(next) - Date.parse(asOf) + spreadMs * Math.random();
    const timer = setTimeout(() => refresh(), Math.min(wait, longestWaitMs));
    return () => clearTimeout(timer);
  }, [asOf, next]);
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

export function PickList({ title, asOf, days }: PickListProps) {
  const t = useTranslations('picks');
  const { entries, put } = usePickSaving();
  const matches = days.flatMap((day) => day.matches);
  const seen = useSeenOpen(matches);
  useLockWatch(asOf, matches);

  function shownFor(match: MatchToPick): ShownPick {
    const entry: PickEntry | undefined = entries.get(pickKey(targetOf(match)));
    return shownPick({ asOf, pick: match.pick }, entry);
  }

  const open = matches.filter((match) => match.open);
  const missing = open.filter((match) => !shownFor(match).made).length;
  const shownDays = days
    .map((day) => ({
      ...day,
      matches: day.matches.filter((match) => match.open || seen.has(match.id)),
    }))
    .filter((day) => day.matches.length > 0);
  const summary =
    missing === 0 ? (
      <Pill tone="success">{t('complete')}</Pill>
    ) : (
      <Pill tone="warning">{t('missing', { count: missing })}</Pill>
    );
  return (
    <>
      <PageSection title={title} end={open.length === 0 ? null : summary}>
        {shownDays.length === 0 ? <NothingToPick /> : <p className={page.hint}>{t('how')}</p>}
      </PageSection>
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
