export interface LineProblem<Code extends string> {
  line: number;
  text: string;
  code: Code;
}

const longestQuote = 80;
const unread =
  /\p{Cf}|\p{Me}|\p{Variation_Selector}|\p{Extended_Pictographic}|\p{Regional_Indicator}/gu;

export function linesOf(text: string): string[] {
  return text.normalize('NFC').replaceAll(unread, '').split('\n');
}

export function keyOf(name: string): string {
  return name
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .replaceAll('’', "'")
    .replaceAll(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function lineProblems<Code extends string>() {
  const problems: LineProblem<Code>[] = [];
  const said = new Set<string>();
  return {
    problems,
    say(line: number, code: Code, quote: string): void {
      const text = quote.slice(0, longestQuote);
      const key = `${line} ${code} ${text}`;
      if (!said.has(key)) {
        said.add(key);
        problems.push({ line, text, code });
      }
    },
  };
}
