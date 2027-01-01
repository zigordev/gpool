import {
  Avatar,
  Card,
  List,
  ListRow,
  Movement,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@zigordev/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '../../../../../../lib/link.ts';
import type { MovedStanding, Rules, Standing } from '../../../../../../lib/pools.ts';
import page from '../../../layout.module.css';
import { inOneLine, useCounts, useGames } from '../../../rule-lines.ts';
import styles from './standings.module.css';

interface MarkProps {
  readonly by: number;
}

export interface RankingProps {
  readonly members: readonly (Standing & Partial<Pick<MovedStanding, 'movement'>>)[];
  readonly rules: Rules;
  readonly pathOf: (memberId: string) => string;
  readonly gained?: boolean;
  readonly byGame?: boolean;
}

function Mark({ by }: MarkProps) {
  const t = useTranslations('standings');
  const count = Math.abs(by);
  return (
    <Movement
      by={by}
      label={by > 0 ? t('up', { count }) : by < 0 ? t('down', { count }) : t('same')}
    />
  );
}

export function Ranking(props: RankingProps) {
  const { members, rules, pathOf, gained = false, byGame = false } = props;
  const t = useTranslations('standings');
  const people = useTranslations('members');
  const format = useFormatter();
  const games = useGames(rules);
  const counts = useCounts(rules);
  const columns = byGame ? games : counts;
  const caption = byGame ? t('byGame') : t('byPoints');
  const moved = members.some(({ movement }) => typeof movement === 'number');
  const shown = members.map((member) => ({
    ...member,
    mark: moved ? <Mark by={member.movement ?? 0} /> : null,
    who: member.you ? people('you', { name: member.name }) : member.name,
    parts: columns.map(({ title, of }) => ({ title, value: format.number(of(member)) })),
    points: format.number(member.points, { signDisplay: gained ? 'exceptZero' : 'auto' }),
  }));
  return (
    <>
      <Card className={styles.list}>
        <List aria-label={caption}>
          {shown.map(({ id, position, name, who, you, points, mark, parts }) => (
            <ListRow
              key={id}
              render={<Link href={pathOf(id)} prefetch={false} />}
              current={you}
              position={position}
              lead={
                <>
                  {mark}
                  <Avatar name={name} />
                </>
              }
              title={who}
              detail={byGame ? inOneLine(parts) : undefined}
              value={points}
            />
          ))}
        </List>
      </Card>
      <Table caption={caption} layout="stack" className={`${page.wide} ${styles.table}`}>
        <TableHead>
          <TableRow>
            <TableHeaderCell numeric>{t('place')}</TableHeaderCell>
            {moved ? (
              <TableHeaderCell>
                <span className="ds-visually-hidden">{t('movement')}</span>
              </TableHeaderCell>
            ) : null}
            <TableHeaderCell>{t('member')}</TableHeaderCell>
            {columns.map(({ title }) => (
              <TableHeaderCell key={title} numeric>
                {title}
              </TableHeaderCell>
            ))}
            <TableHeaderCell numeric>{t('points')}</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {shown.map(({ id, position, who, you, points, mark, parts }) => (
            <TableRow key={id} current={you}>
              <TableCell numeric>{position}</TableCell>
              {moved ? <TableCell>{mark}</TableCell> : null}
              <TableCell rowHeader className={styles.name}>
                <Link href={pathOf(id)} prefetch={false}>
                  {who}
                </Link>
              </TableCell>
              {parts.map(({ title, value }) => (
                <TableCell key={title} numeric>
                  {value}
                </TableCell>
              ))}
              <TableCell numeric>
                <strong>{points}</strong>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
