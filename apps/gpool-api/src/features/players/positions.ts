import type { playerPositions } from '../../db/schema.ts';
import { keyOf } from '../pasted-list.ts';

export type Position = (typeof playerPositions)[number];

const shortForms: Readonly<Record<Position, readonly string[]>> = {
  goalkeeper: ['GK', 'POR'],
  defender: ['DF', 'DEF'],
  midfielder: ['MF', 'CEN', 'MED'],
  forward: ['FW', 'DEL'],
};

const words: Readonly<Record<Position, readonly string[]>> = {
  goalkeeper: [
    'goalkeeper',
    'keeper',
    'portero',
    'portera',
    'porteria',
    'guardameta',
    'arquero',
    'arquera',
  ],
  defender: [
    'defender',
    'defence',
    'defense',
    'defensa',
    'defensor',
    'defensora',
    'zaguero',
    'zaguera',
  ],
  midfielder: [
    'midfielder',
    'midfield',
    'centrocampista',
    'centro del campo',
    'mediocampista',
    'mediocampo',
    'mediocentro',
    'medio',
    'volante',
  ],
  forward: [
    'forward',
    'attacker',
    'attack',
    'striker',
    'delantero',
    'delantera',
    'atacante',
    'ataque',
  ],
};

const positions = Object.keys(words) as Position[];
const byShortForm = new Map(
  positions.flatMap((position) => shortForms[position].map((form) => [form, position] as const))
);
const byWord = new Map(
  positions.flatMap((position) =>
    words[position]
      .flatMap((word) => [word, `${word}s`, `${word}es`])
      .map((word) => [word, position] as const)
  )
);
const lastMark = /\s*[.:]$/;

export function shortFormOf(text: string): Position | undefined {
  const cut = text.replace(lastMark, '');
  return byShortForm.get(cut === text ? text : cut.toUpperCase());
}

export function positionOf(text: string): Position | undefined {
  return shortFormOf(text) ?? byWord.get(keyOf(text.replace(lastMark, '')));
}
