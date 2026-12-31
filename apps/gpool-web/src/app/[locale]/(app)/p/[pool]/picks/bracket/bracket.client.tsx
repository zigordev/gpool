'use client';

import { Icon, LinkButton, PageTabs } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { type MouseEvent, useRef } from 'react';
import { useSearchParams } from '../../../../../../../i18n/navigation.ts';
import {
  type ReadyBracket,
  roundStepsOf,
  stateOfAll,
  type TreeRound,
} from '../../../../../../../lib/brackets.ts';
import { Link } from '../../../../../../../lib/link.ts';
import { bracketPath, placeIn } from '../../../../../../../lib/round-choice.ts';
import page from '../../../../layout.module.css';
import { PickState } from '../pick-state.client.tsx';
import styles from './bracket.module.css';
import { useFilling } from './filling.client.ts';
import { Groups, WildCards } from './groups.client.tsx';
import { OneRound, Tree } from './rounds.client.tsx';

export interface BracketProps {
  readonly shortId: string;
  readonly bracket: ReadyBracket;
  readonly roundNames: Readonly<Record<string, string>>;
  readonly locks: string | null;
}

function stepHere(event: MouseEvent<HTMLAnchorElement>): boolean {
  const { button, metaKey, ctrlKey, shiftKey, altKey, currentTarget } = event;
  if (button !== 0 || metaKey || ctrlKey || shiftKey || altKey) {
    return false;
  }
  event.preventDefault();
  window.history.pushState(null, '', currentTarget.href);
  return true;
}

export function Bracket({ shortId, bracket, roundNames, locks }: BracketProps) {
  const t = useTranslations('bracket');
  const picks = useTranslations('picks');
  const place = placeIn(useSearchParams().get('round') ?? undefined) ?? 1;
  const filling = useFilling(bracket);
  const steps = useRef<HTMLDivElement>(null);
  const goesOn = useRef(false);

  const { open, tree, shown } = filling;
  const nameOf = ({ id }: TreeRound) => roundNames[id] ?? '';
  const { steps: rounds, joined } = roundStepsOf(tree);
  const hasGroups = tree.groups.length > 0;
  const tabs = [
    ...(hasGroups ? [t('groups')] : []),
    ...rounds.map(({ round }) => nameOf(round)),
  ].map((label, at) => ({ label, href: bracketPath(shortId, at + 1) }));
  const at = place > tabs.length ? 0 : place - 1;
  const step = rounds[hasGroups ? at - 1 : at];
  const next = tabs[at + 1];

  function arrive(part: HTMLDivElement | null) {
    if (part !== null && goesOn.current) {
      goesOn.current = false;
      steps.current?.scrollIntoView({ block: 'start' });
      part.focus({ preventScroll: true });
    }
  }

  const parts = [
    hasGroups ? (
      <div key="groups" className={step === undefined ? styles.everywhere : styles.computers}>
        <Groups filling={filling} />
        <WildCards filling={filling} />
      </div>
    ) : null,
    <div key="tree" className={styles.computers}>
      <Tree steps={rounds} joined={joined} nameOf={nameOf} filling={filling} />
    </div>,
  ];
  return (
    <div className={`${styles.bracket} ${page.widest}`}>
      <div className={styles.top}>
        <p>
          {locks} {open ? picks('how') : null}
        </p>
        <PickState state={stateOfAll(shown)} open={open} />
      </div>
      <div ref={steps} className={styles.phones}>
        <PageTabs
          label={t('steps')}
          tabs={tabs}
          pathname={bracketPath(shortId, at + 1)}
          renderLink={({ href }) => <Link href={href} prefetch={false} onClick={stepHere} />}
        />
      </div>
      {step === undefined ? null : (
        <div key={at} ref={arrive} tabIndex={-1} className={styles.phones}>
          <OneRound step={step} nameOf={nameOf} filling={filling} />
        </div>
      )}
      {open ? parts : parts.toReversed()}
      {next === undefined ? null : (
        <div className={styles.phones}>
          <div className={page.actions}>
            <LinkButton
              render={
                <Link
                  href={next.href}
                  prefetch={false}
                  onClick={(event) => {
                    goesOn.current = stepHere(event);
                  }}
                />
              }
              variant="outline"
              tone="neutral"
              endIcon={<Icon name="chevron-right" />}
            >
              {next.label}
            </LinkButton>
          </div>
        </div>
      )}
    </div>
  );
}
