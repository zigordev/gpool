const oneSign = /^(?:[1-9][A-Z]{1,26}|[WL][1-9]\d{0,2})$/;

export interface Origin {
  readonly from: 'winner' | 'loser' | 'first' | 'second' | 'third' | 'other';
  readonly place: string;
  readonly of: string;
}

const kinds: Readonly<Record<string, Origin['from']>> = {
  W: 'winner',
  L: 'loser',
  1: 'first',
  2: 'second',
  3: 'third',
};

export function originIn(sign: string): Origin {
  const place = sign.slice(0, 1);
  const of = sign.slice(1);
  return {
    from: kinds[place] ?? 'other',
    place,
    of: /\d/.test(of) ? of : [...of].join('/'),
  };
}

export function shortOrigin(sign: string): string {
  const { place, of } = originIn(sign);
  return `${place}${of}`;
}

export function typedOrigin(text: string): string {
  return text.replaceAll(/[\s/,]+/g, '').toUpperCase();
}

export function isOrigin(sign: string): boolean {
  return oneSign.test(sign);
}
