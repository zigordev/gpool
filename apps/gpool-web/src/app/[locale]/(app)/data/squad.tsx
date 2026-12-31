import { Card, List, ListRow } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { Link } from '../../../../lib/link.ts';
import { type Player, positions } from '../../../../lib/seasons.ts';
import styles from './data.module.css';

type InSquad = Pick<Player, 'name' | 'position' | 'shirtNumber'>;

export interface SquadProps<Listed extends InSquad> {
  readonly players: readonly Listed[];
  readonly hrefOf?: (player: Listed) => string;
}

export function Squad<Listed extends InSquad>({ players, hrefOf }: SquadProps<Listed>) {
  const t = useTranslations('positions');
  const titles = {
    goalkeeper: t('goalkeepers'),
    defender: t('defenders'),
    midfielder: t('midfielders'),
    forward: t('forwards'),
  };
  const halves = [positions.slice(0, 2), positions.slice(2)]
    .map((half) =>
      half
        .map((position) => ({
          position,
          players: players.filter((player) => player.position === position),
        }))
        .filter((line) => line.players.length > 0)
    )
    .filter((half) => half.length > 0);

  function rowOf(player: Listed) {
    const parts = { position: player.shirtNumber ?? '', title: player.name };
    return hrefOf === undefined ? (
      <ListRow key={player.name} {...parts} />
    ) : (
      <ListRow key={player.name} {...parts} render={<Link href={hrefOf(player)} />} />
    );
  }

  return (
    <div className={styles.squad}>
      {halves.map((half) => (
        <div key={half[0]?.position} className={styles.half}>
          {half.map((line) => (
            <Card
              key={line.position}
              title={<h3>{titles[line.position]}</h3>}
              end={line.players.length}
            >
              <List>{line.players.map(rowOf)}</List>
            </Card>
          ))}
        </div>
      ))}
    </div>
  );
}
