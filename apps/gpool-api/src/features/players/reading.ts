import { keyOf, lineProblems, linesOf } from '../pasted-list.ts';
import { type Position, positionOf, shortFormOf } from './positions.ts';
import { longestPlayerName, type PlayerLineProblem, type PlayersReading } from './schemas.ts';

export interface KnownPlayer {
  readonly name: string;
  readonly shirtNumber: number | null;
}

interface Found {
  readonly name: string;
  readonly position: Position | undefined;
  readonly shirtNumber: number | null;
}

interface Line {
  readonly typed: string;
  readonly heading?: string;
  readonly position?: Position | undefined;
  readonly found: readonly Found[];
}

const inBrackets = /[([]([^)\]]*)[)\]]/g;
const listMark = /^[-–—•*·]\s+/;
const dash = /^[-–—]$/;
const letter = /\p{L}/u;
const numberFirst = /^#?(\d{1,2})(?:[.):]\s*|\s+(?:[-–—]\s+)?)(?=\D)/;
const numberAlone = /^\d{1,2}\.?$/;
const lastOfList = /\s+(?:y|and|e(?=\s+h?i))\s+/i;
const marksAround = /^[-–—:;,.*\s]+|[-–—:;,*\s]+$/g;
const captain = /[-–—:;,*\s]+(?:captain|capit[aá]na?)[-–—:;,.*\s]*$/i;
const shortEnding = /(?:^|[\s.])\p{L}{1,2}\.$/u;
const tableHeads = new Set([
  'player',
  'name',
  'nombre',
  'jugador',
  'jugadora',
  'pos',
  'pos.',
  'position',
  'posicion',
]);
const coaches = new Set([
  'coach',
  'headcoach',
  'manager',
  'entrenador',
  'entrenadora',
  'seleccionador',
  'seleccionadora',
  'directortecnico',
  'directoratecnica',
  'dt',
]);

function tidy(text: string): string {
  return text.replaceAll(/\s+/g, ' ').trim();
}

function isFilled(text: string): boolean {
  return text !== '';
}

function withoutBrackets(text: string): string {
  return tidy(
    text.replaceAll(inBrackets, (_, inner: string) =>
      positionOf(tidy(inner)) === undefined ? ' ' : ` - ${inner} `
    )
  );
}

function bare(name: string): string {
  const cut = name.replace(captain, '').replaceAll(marksAround, '');
  return cut.endsWith('.') && !shortEnding.test(cut) ? cut.slice(0, -1).trim() : cut;
}

function shirtNumberOf(digits: string): number | null {
  return Number.parseInt(digits, 10) || null;
}

function numbered(text: string): { readonly shirtNumber: number | null; readonly rest: string } {
  const start = numberFirst.exec(text);
  return start === null
    ? { shirtNumber: null, rest: text }
    : { shirtNumber: shirtNumberOf(start[1] ?? ''), rest: text.slice(start[0].length) };
}

function isCoach(text: string): boolean {
  return coaches.has(keyOf(text).replaceAll(/[^\p{L}]/gu, ''));
}

function playerOfWords(text: string, above: Position | undefined): Found {
  const before = numbered(text);
  const words = before.rest.split(' ');
  let own = positionOf(words[0] ?? '');
  if (own !== undefined) {
    words.shift();
  } else {
    const last = words.at(-1) ?? '';
    const standsApart = above === undefined || dash.test(words.at(-2) ?? '');
    own = standsApart ? positionOf(last) : shortFormOf(last);
    if (own !== undefined) {
      words.pop();
    }
  }
  const after = numbered(words.join(' '));
  return {
    name: bare(after.rest),
    position: own ?? above,
    shirtNumber: before.shirtNumber ?? after.shirtNumber,
  };
}

function playerOfCells(cells: readonly string[], above: Position | undefined): Found[] {
  const positionAt = cells.findIndex((cell) => positionOf(cell) !== undefined);
  const isHead = positionAt < 0 && cells.some((cell) => tableHeads.has(keyOf(cell)));
  if (isHead || isCoach(cells[0] ?? '')) {
    return [];
  }
  const nameAt = cells.findIndex((cell, at) => at !== positionAt && letter.test(cell));
  const nameCell = withoutBrackets(cells[nameAt] ?? '');
  const { shirtNumber, rest } = numbered(nameCell);
  const player =
    positionAt < 0
      ? playerOfWords(nameCell, above)
      : { name: bare(rest), position: positionOf(cells[positionAt] ?? ''), shirtNumber };
  const numberCell = cells.find(
    (cell, at) => numberAlone.test(cell) && (at < nameAt || cells.length <= 3)
  );
  return [
    {
      ...player,
      shirtNumber: numberCell === undefined ? player.shirtNumber : shirtNumberOf(numberCell),
    },
  ];
}

function playersOfList(text: string, above: Position | undefined, isList: boolean): Found[] {
  const parts = text.split(/[,;]/).map(tidy).filter(isFilled);
  if (parts.length > 1 && parts.filter((part) => positionOf(part) !== undefined).length === 1) {
    return playerOfCells(parts, above);
  }
  const names =
    isList || parts.length > 1 ? parts.flatMap((part) => part.split(lastOfList)) : parts;
  return names.map((name) => playerOfWords(name, above));
}

function lineOf(row: string, above: Position | undefined): Line {
  const cells = row.split('\t').map(tidy).filter(isFilled);
  const typed = cells.join(' ');
  if (cells.length > 1) {
    return { typed, found: playerOfCells(cells, above) };
  }
  const text = withoutBrackets(typed).replace(listMark, '');
  if (positionOf(text) !== undefined) {
    return { typed, heading: text, position: positionOf(text), found: [] };
  }
  const [, heading, rest = ''] = /^(\D[^:]*):(.*)$/.exec(text) ?? [];
  if (heading === undefined) {
    return { typed, found: playersOfList(text, above, false) };
  }
  if (isCoach(heading)) {
    return { typed, found: [] };
  }
  const position = positionOf(`${heading}:`);
  return { typed, heading, position, found: playersOfList(rest, position, true) };
}

export function readPlayers(text: string, squad: readonly KnownPlayer[]): PlayersReading {
  const players: PlayersReading['players'] = [];
  const { problems, say } = lineProblems<PlayerLineProblem>();
  const names = new Set(squad.map(({ name }) => keyOf(name)));
  const numbers = new Set(squad.map(({ shirtNumber }) => shirtNumber));
  let above: Position | undefined;
  let lost = false;

  function add({ name, position, shirtNumber }: Found): PlayerLineProblem | undefined {
    const key = keyOf(name);
    if (!letter.test(name)) {
      return 'name_missing';
    }
    if (name.length > longestPlayerName) {
      return 'name_too_long';
    }
    if (position === undefined) {
      return 'position_missing';
    }
    if (names.has(key)) {
      return 'player_twice';
    }
    if (shirtNumber !== null && numbers.has(shirtNumber)) {
      return 'number_twice';
    }
    names.add(key);
    numbers.add(shirtNumber);
    players.push({ name, position, shirtNumber });
    return undefined;
  }

  for (const [index, row] of linesOf(text).entries()) {
    const line = index + 1;
    const { typed, heading, position, found } = lineOf(row, above);
    if (heading !== undefined) {
      above = position;
      lost = position === undefined;
      if (lost) {
        say(line, 'position_unknown', heading);
      }
    }
    for (const player of found) {
      const code = lost && player.position === undefined ? undefined : add(player);
      if (code !== undefined) {
        say(line, code, letter.test(player.name) ? player.name : typed);
      }
    }
  }

  const noPosition =
    players.length === 0 && problems.every(({ code }) => code === 'position_missing');
  return { players, problems: noPosition ? problems.slice(0, 1) : problems };
}
