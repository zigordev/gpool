'use client';

import { PageSection } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import {
  comesFromGroups,
  hasOpenSides,
  matchesIn,
  missingWinners,
  type RoundStep,
  type RoundSteps,
  type TreeMatch,
  type TreeRound,
} from '../../../../../../../lib/brackets.ts';
import page from '../../../../layout.module.css';
import styles from './bracket.module.css';
import { CountPill } from './count-pill.tsx';
import type { FillingProps } from './groups.client.tsx';
import { Champion, TieBox, TieCards } from './ties.client.tsx';

interface RoundsProps extends FillingProps {
  readonly nameOf: (round: TreeRound) => string;
}

export interface OneRoundProps extends RoundsProps {
  readonly step: RoundStep;
}

export function OneRound({ step, nameOf, filling }: OneRoundProps) {
  const t = useTranslations('bracket');
  const { open, shown } = filling;
  const { round, third, final } = step;
  const matches = matchesIn(step);
  const goesOn = comesFromGroups(round.matches) ? t('fromGroups') : t('goesOn');
  const Tie = open ? TieCards : TieBox;
  const tieOf = (match: TreeMatch) => <Tie key={match.id} match={match} filling={filling} />;
  return (
    <>
      <PageSection
        title={nameOf(round)}
        end={open ? <CountPill missing={missingWinners(matches, shown)} /> : null}
      >
        <div className={styles.part}>
          {open ? (
            <p className={page.hint}>
              {final === undefined ? goesOn : t('wins')}{' '}
              {hasOpenSides(matches, shown) ? t('fills') : null}
            </p>
          ) : null}
          <div className={styles.ties}>{round.matches.map(tieOf)}</div>
        </div>
      </PageSection>
      {final === undefined ? null : (
        <PageSection title={t('champion')} variant="label">
          <Champion match={final} filling={filling} />
        </PageSection>
      )}
      {third === undefined ? null : (
        <PageSection title={nameOf(third)} variant="label">
          <div className={styles.ties}>{third.matches.map(tieOf)}</div>
        </PageSection>
      )}
    </>
  );
}

export interface TreeProps extends RoundsProps, RoundSteps {}

export function Tree({ steps, joined, nameOf, filling }: TreeProps) {
  const t = useTranslations('bracket');
  const { open, shown } = filling;
  const matches = steps.flatMap(matchesIn);
  const { third, final } = steps.at(-1) ?? {};
  return (
    <PageSection
      title={t('yours')}
      end={open ? <CountPill missing={missingWinners(matches, shown)} /> : null}
    >
      <div className={styles.part}>
        {open ? (
          <p className={page.hint}>
            {comesFromGroups(matches) ? t('treeFromGroups') : t('tree')}{' '}
            {hasOpenSides(matches, shown) ? t('fills') : null}
          </p>
        ) : null}
        <div className={styles.tree} data-joined={joined || undefined}>
          {steps.map(({ round, cells }, at) => {
            const feeders = steps[at - 1]?.cells ?? [];
            const isLast = at === steps.length - 1;
            return (
              <div key={round.id} className={styles.round}>
                <h3>{nameOf(round)}</h3>
                <div className={styles.column}>
                  {cells.map((match, cell) => {
                    const place = `${round.id} ${cell}`;
                    const isFed = feeders.slice(2 * cell, 2 * cell + 2).some((one) => one !== null);
                    return (
                      <div
                        key={place}
                        className={styles.cell}
                        data-fed={isFed || undefined}
                        data-leads={match === null || isLast ? undefined : ''}
                      >
                        {match === null ? null : <TieBox match={match} filling={filling} />}
                      </div>
                    );
                  })}
                  {isLast && third !== undefined ? (
                    <div className={styles.third}>
                      <h3>{nameOf(third)}</h3>
                      {third.matches.map((match) => (
                        <TieBox key={match.id} match={match} filling={filling} />
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
          {final === undefined ? null : (
            <div className={styles.round}>
              <h3>{t('champion')}</h3>
              <div className={styles.column}>
                <div className={styles.cell} data-fed="" data-crowns="">
                  <Champion match={final} filling={filling} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </PageSection>
  );
}
