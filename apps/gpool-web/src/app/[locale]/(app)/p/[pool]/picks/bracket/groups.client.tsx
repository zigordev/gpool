'use client';

import { Card, ChipGroup, Icon, List, ListRow, PageSection, Pill, ToggleChip } from '@zigordev/ui';
import { openPlaces } from 'gpool-bracket';
import { useFormatter, useTranslations } from 'next-intl';
import {
  type Fate,
  fatesIn,
  missingPlaces,
  missingWildCards,
  orderAfter,
  type TreeGroup,
} from '../../../../../../../lib/brackets.ts';
import page from '../../../../layout.module.css';
import styles from './bracket.module.css';
import { type Filling, useEarlyPresses } from './filling.client.ts';
import { NotSaved } from './not-saved.tsx';

export interface FillingProps {
  readonly filling: Filling;
}

function ordinal(place: number): 'first' | 'second' | 'third' | 'other' {
  return (['first', 'second', 'third'] as const)[place - 1] ?? 'other';
}

function PlaceMark({
  place,
  fate,
  isLast,
}: {
  readonly place: number;
  readonly fate: Fate;
  readonly isLast: boolean;
}) {
  const t = useTranslations('bracket');
  if (place === 0) {
    return <span className={styles.place} />;
  }
  if (fate === 'out' && isLast) {
    return t('out');
  }
  return (
    <span className={styles.place} data-fate={fate}>
      {place}
    </span>
  );
}

interface GroupCardProps extends FillingProps {
  readonly group: TreeGroup;
  readonly fateOf: (place: number) => Fate;
}

function GroupCard({ group, fateOf, filling }: GroupCardProps) {
  const t = useTranslations('season');
  const { open, shown, nameOf, pickGroup } = filling;
  const order = shown.orders.get(group.id) ?? [];
  const placeOf = (teamId: string) => order.indexOf(teamId) + 1;
  const rankOf = ({ id }: { readonly id: string }) => placeOf(id) || order.length + 1;
  const teams = open
    ? group.teams
    : group.teams.toSorted((one, other) => rankOf(one) - rankOf(other));
  const done = openPlaces(order) === 0 ? <Icon name="check" /> : null;
  return (
    <Card
      title={<h3>{t('group', { name: group.name })}</h3>}
      end={shown.states.get(group.id) === 'unsaved' ? <NotSaved /> : done}
    >
      <List>
        {teams.map(({ id }) => {
          const place = placeOf(id);
          const parts = {
            title: nameOf(id),
            end: <PlaceMark place={place} fate={fateOf(place)} isLast={place === order.length} />,
          };
          return open ? (
            <ListRow
              key={id}
              {...parts}
              render={
                <button
                  type="button"
                  aria-pressed={place > 0}
                  onClick={() => pickGroup(group.id, { teamIds: orderAfter(order, id, group) })}
                />
              }
            />
          ) : (
            <ListRow key={id} {...parts} />
          );
        })}
      </List>
    </Card>
  );
}

export function Groups({ filling }: FillingProps) {
  const t = useTranslations('bracket');
  const picks = useTranslations('picks');
  const { open, tree, shown } = filling;
  const { wildCards } = shown;
  const fateOf = fatesIn(tree);
  const missing = missingPlaces(shown);
  const [direct, ...others] = new Set(
    tree.groups.map(
      ({ name, teams }) => teams.filter((_, at) => fateOf(name, at + 1) === 'through').length
    )
  );
  const goThrough =
    direct === undefined || direct === 0 || others.length > 0
      ? null
      : t('goThrough', {
          count: direct,
          thirds: wildCards?.place === 3 ? wildCards.count : 0,
        });
  return (
    <PageSection
      title={t('groups')}
      end={
        open ? (
          <Pill tone={missing === 0 ? 'success' : 'warning'}>
            {missing === 0 ? picks('complete') : t('placesMissing', { count: missing })}
          </Pill>
        ) : null
      }
    >
      <div className={styles.part}>
        {open ? (
          <p className={page.hint}>
            {t('inOrder')} {goThrough}
          </p>
        ) : null}
        <div className={styles.groups}>
          {tree.groups.map((group) => {
            const isChosen = wildCards?.groupIds.includes(group.id) ?? false;
            return (
              <GroupCard
                key={group.id}
                group={group}
                filling={filling}
                fateOf={(place) => {
                  const fate = fateOf(group.name, place);
                  return fate === 'maybe' && isChosen ? 'through' : fate;
                }}
              />
            );
          })}
        </div>
      </div>
    </PageSection>
  );
}

export function WildCards({ filling }: FillingProps) {
  const t = useTranslations('bracket');
  const matches = useTranslations('matches');
  const format = useFormatter();
  const { open, tree, shown, nameOf, pickGroup } = filling;
  const { wildCards } = shown;
  const isChosen = (groupId: string) => wildCards?.groupIds.includes(groupId) ?? false;
  const toggle = (groupId: string) => pickGroup(groupId, { wildCard: !isChosen(groupId) });
  const chips = useEarlyPresses((inputs) => {
    for (const { value } of inputs.filter((input) => input.checked !== isChosen(input.value))) {
      toggle(value);
    }
  });
  if (wildCards === null) {
    return null;
  }
  const { place, count, groupIds } = wildCards;
  const best = { from: ordinal(place), place };
  const title = t('best', best);
  const missing = missingWildCards(shown);
  const fateOf = fatesIn(tree);
  const nameIn = ({ id, name }: TreeGroup) => {
    const teamId = shown.orders.get(id)?.[place - 1] ?? null;
    return teamId === null ? t('from', { ...best, of: name }) : nameOf(teamId);
  };
  if (!open) {
    const chosen = tree.groups.filter(({ id }) => isChosen(id)).map(nameIn);
    return (
      <PageSection title={title}>
        <p>
          {chosen.length === 0
            ? matches('noPick')
            : t('bestChosen', { teams: format.list(chosen) })}
        </p>
      </PageSection>
    );
  }
  return (
    <PageSection
      title={title}
      end={
        <Pill tone={missing === 0 ? 'success' : 'warning'}>
          {t('chosen', { chosen: groupIds.length, count })}
        </Pill>
      }
    >
      <div className={styles.part}>
        <p className={page.hint}>{t('chooseBest', { ...best, count })}</p>
        <ChipGroup ref={chips} aria-label={title}>
          {tree.groups
            .filter(({ name }) => fateOf(name, place) === 'maybe')
            .map((group) => (
              <ToggleChip
                key={group.id}
                value={group.id}
                checked={isChosen(group.id)}
                disabled={!isChosen(group.id) && groupIds.length >= count}
                onChange={() => toggle(group.id)}
              >
                {nameIn(group)}
              </ToggleChip>
            ))}
        </ChipGroup>
      </div>
    </PageSection>
  );
}
