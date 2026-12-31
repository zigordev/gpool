import { Card, List, ListRow, PageSection } from '@zigordev/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { kickOffFormat } from '../../../../lib/kick-offs.ts';
import { Link } from '../../../../lib/link.ts';
import { shortOrigin } from '../../../../lib/origins.ts';
import {
  type BracketFlaw,
  matchPath,
  type Round,
  roundPath,
  type SeasonDetail,
} from '../../../../lib/seasons.ts';
import page from '../layout.module.css';
import { useMatchTitle } from '../use-match-title.ts';

const mostRows = 8;

export interface BracketCheckProps {
  readonly season: Pick<SeasonDetail, 'id' | 'stages' | 'bracket'>;
  readonly nameOf: (round: Pick<Round, 'kind' | 'position'>) => string;
}

export function BracketCheck({ season, nameOf }: BracketCheckProps) {
  const t = useTranslations('season');
  const words = useTranslations('match');
  const format = useFormatter();
  const titleOf = useMatchTitle();
  const { id: seasonId, stages, bracket } = season;
  const rounds = stages.flatMap((stage) => (stage.kind === 'knockout' ? stage.rounds : []));
  if (bracket === null || rounds.every(({ knownMatches }) => knownMatches === 0)) {
    return null;
  }
  const names = new Map(rounds.map((round) => [round.id, nameOf(round)]));

  function wordsOf({ code, origin }: BracketFlaw): string {
    const place = origin === null ? '' : shortOrigin(origin);
    switch (code) {
      case 'matches_missing':
        return t('matchesMissing');
      case 'number_missing':
        return t('numberMissing');
      case 'number_twice':
        return t('numberTwice');
      case 'origin_missing':
        return t('originMissing');
      case 'origin_unknown':
        return t('originUnknown', { place });
      case 'origin_twice':
        return t('originTwice', { place });
      case 'goes_nowhere':
        return t('goesNowhere');
    }
  }

  function headOf({ match, origin, roundId }: BracketFlaw) {
    if (match === null) {
      return {
        href: roundPath(seasonId, roundId),
        title: origin === null ? names.get(roundId) : shortOrigin(origin),
        about: [],
      };
    }
    const { id, number, kickOff } = match;
    const moment = format.dateTime(new Date(kickOff), kickOffFormat);
    return {
      href: `${matchPath(seasonId, id)}/edit`,
      title: titleOf(match),
      about: number === null ? [moment] : [words('number', { number }), moment],
    };
  }

  const rows = [
    ...Map.groupBy(bracket.flaws, ({ match, origin, roundId }) => match?.id ?? origin ?? roundId),
  ].flatMap(([key, [first, ...more]]) =>
    first === undefined ? [] : [{ key, ...headOf(first), flaws: [first, ...more].map(wordsOf) }]
  );

  return (
    <PageSection title={t('bracket')}>
      <p className={page.hint}>{rows.length === 0 ? t('bracketWhole') : t('bracketHint')}</p>
      {rows.length === 0 ? null : (
        <Card>
          <List>
            {rows.slice(0, mostRows).map(({ key, href, title, about, flaws }) => (
              <ListRow
                key={key}
                render={<Link href={href} />}
                title={title}
                detail={[...about, ...flaws].join(' · ')}
              />
            ))}
          </List>
        </Card>
      )}
      {rows.length > mostRows ? <p>{t('moreFlaws', { count: rows.length - mostRows })}</p> : null}
    </PageSection>
  );
}
