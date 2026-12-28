import { describe, expect, it } from 'vitest';
import { keyOf, lineProblems, linesOf } from './pasted-list.ts';

describe('the lines of a list', () => {
  it('come without pictures and without marks that nobody sees', () => {
    expect(linesOf('🇪🇸 Espan\u0303a\n⚽️ Por\u00ADtugal\u200B\n🏴󠁧󠁢󠁥󠁮󠁧󠁿 England')).toEqual([
      ' España',
      ' Portugal',
      ' England',
    ]);
  });
});

describe('the key of a name', () => {
  it('tells two names apart by their letters only', () => {
    expect(keyOf('  Países   Bajos ')).toBe(keyOf('paises bajos'));
    expect(keyOf('N’Golo Kanté')).toBe(keyOf("n'golo kante"));
    expect(keyOf('Niger')).not.toBe(keyOf('Nigeria'));
  });
});

describe('the problems of a list', () => {
  it('are said once for a line, and quote a long one in part', () => {
    const { problems, say } = lineProblems<'twice' | 'too_long'>();

    say(1, 'twice', 'Spain');
    say(1, 'twice', 'Spain');
    say(2, 'twice', 'Spain');
    say(3, 'too_long', 'x'.repeat(200));

    expect(problems).toEqual([
      { line: 1, text: 'Spain', code: 'twice' },
      { line: 2, text: 'Spain', code: 'twice' },
      { line: 3, text: 'x'.repeat(80), code: 'too_long' },
    ]);
  });
});
