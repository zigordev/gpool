'use client';

import { Icon, RadioCard, RadioGroup } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { TreeMatch } from '../../../../../../../lib/brackets.ts';
import { originIn } from '../../../../../../../lib/origins.ts';
import styles from './bracket.module.css';
import { type Filling, useEarlyPresses } from './filling.client.ts';
import type { FillingProps } from './groups.client.tsx';
import { NotSaved } from './not-saved.tsx';

interface Side {
  readonly at: 'home' | 'away';
  readonly teamId: string | null;
  readonly name: string;
  readonly from: string | null;
}

interface TieProps extends FillingProps {
  readonly match: TreeMatch;
}

function useSides(match: TreeMatch, { tree, shown, nameOf }: Filling): readonly [Side, Side] {
  const t = useTranslations('bracket');
  const tie = shown.ties.get(match.id);
  const signs = { home: match.homeOrigin, away: match.awayOrigin };

  function sideOn(at: Side['at']): Side {
    const teamId = tie?.[at] ?? null;
    const sign = signs[at];
    const origin = sign === null ? undefined : originIn(sign);
    if (origin === undefined || origin.from === 'winner' || origin.from === 'loser') {
      return { at, teamId, name: teamId === null ? t('open') : nameOf(teamId), from: null };
    }
    if (teamId === null) {
      return { at, teamId, name: t('from', { ...origin }), from: null };
    }
    const group = tree.groups.find(({ teams }) => teams.some(({ id }) => id === teamId));
    const from = t('from', { ...origin, of: group?.name ?? origin.of });
    return { at, teamId, name: nameOf(teamId), from };
  }

  return [sideOn('home'), sideOn('away')];
}

function titleOf([home, away]: readonly [Side, Side]): string {
  return `${home.name} – ${away.name}`;
}

function useEarlyWinner({ match, filling }: TieProps, winner: string | null) {
  return useEarlyPresses((inputs) => {
    const early = inputs.find(({ checked }) => checked)?.value;
    if (early !== undefined && early !== winner) {
      filling.pickWinner(match.id, early);
    }
  });
}

export function TieCards({ match, filling }: TieProps) {
  const sides = useSides(match, filling);
  const winner = filling.shown.ties.get(match.id)?.winner ?? null;
  const isUnsaved = filling.shown.states.get(match.id) === 'unsaved';
  const cards = useEarlyWinner({ match, filling }, winner);
  return (
    <RadioGroup ref={cards} aria-label={titleOf(sides)} columns={2}>
      {sides.map(({ at, teamId, name, from }) => {
        const isWinner = teamId !== null && teamId === winner;
        return (
          <RadioCard
            key={at}
            name={`step ${match.id}`}
            value={teamId ?? ''}
            checked={isWinner}
            disabled={teamId === null}
            onChange={({ target }) => filling.pickWinner(match.id, target.value)}
          >
            {name} {isWinner && isUnsaved ? <NotSaved /> : null}
            {from === null ? null : <span className={styles.from}>{from}</span>}
          </RadioCard>
        );
      })}
    </RadioGroup>
  );
}

interface SlotProps {
  readonly side: Side;
  readonly isWinner: boolean;
  readonly isUnsaved: boolean;
}

function Slot({ side, isWinner, isUnsaved }: SlotProps) {
  const winner = isUnsaved ? <NotSaved /> : <Icon name="check" className={styles.tick} />;
  return (
    <>
      <span className={styles.name}>{side.name}</span>
      {isWinner ? winner : null}
    </>
  );
}

function OpenTie({ match, filling }: TieProps) {
  const sides = useSides(match, filling);
  const winner = filling.shown.ties.get(match.id)?.winner ?? null;
  const isUnsaved = filling.shown.states.get(match.id) === 'unsaved';
  const tie = useEarlyWinner({ match, filling }, winner);
  return (
    <fieldset ref={tie} className={styles.tie} aria-label={titleOf(sides)}>
      {sides.map((side) => {
        const isWinner = side.teamId !== null && side.teamId === winner;
        const slot = <Slot side={side} isWinner={isWinner} isUnsaved={isUnsaved} />;
        return side.teamId === null ? (
          <div key={side.at} className={styles.slot} data-open="">
            {slot}
          </div>
        ) : (
          <label key={side.at} className={styles.slot} data-on={isWinner || undefined}>
            <input
              type="radio"
              className="ds-visually-hidden"
              name={`tree ${match.id}`}
              value={side.teamId}
              checked={isWinner}
              onChange={({ target }) => filling.pickWinner(match.id, target.value)}
            />
            {slot}
          </label>
        );
      })}
    </fieldset>
  );
}

function LockedTie({ match, filling }: TieProps) {
  const t = useTranslations('matches');
  const sides = useSides(match, filling);
  const winner = filling.shown.ties.get(match.id)?.winner ?? null;
  return (
    <ul className={styles.tie} aria-label={titleOf(sides)}>
      {sides.map((side) => {
        const isWinner = side.teamId !== null && side.teamId === winner;
        return (
          <li
            key={side.at}
            className={styles.slot}
            data-on={isWinner || undefined}
            data-open={side.teamId === null ? '' : undefined}
          >
            <Slot side={side} isWinner={isWinner} isUnsaved={false} />
            {isWinner ? <span className="ds-visually-hidden">{t('yours')}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

export function TieBox({ match, filling }: TieProps) {
  return filling.open ? (
    <OpenTie match={match} filling={filling} />
  ) : (
    <LockedTie match={match} filling={filling} />
  );
}

export interface ChampionProps extends FillingProps {
  readonly match: TreeMatch;
}

export function Champion({ match, filling }: ChampionProps) {
  const t = useTranslations('bracket');
  const winner = filling.shown.ties.get(match.id)?.winner ?? null;
  return (
    <p className={styles.champion} data-open={winner === null ? '' : undefined}>
      <Icon name="trophy" />
      {winner === null ? t('open') : filling.nameOf(winner)}
    </p>
  );
}
