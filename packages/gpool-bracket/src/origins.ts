export type Origin =
  | { readonly from: 'group'; readonly place: number; readonly groups: readonly string[] }
  | { readonly from: 'winner' | 'loser'; readonly match: number };

export const originSign = /^(?:[1-9][A-Z]{1,26}|[WL][1-9]\d{0,2})$/;

export function originIn(sign: string): Origin {
  const [first = '', ...others] = sign;
  if (first === 'W' || first === 'L') {
    return { from: first === 'W' ? 'winner' : 'loser', match: Number(others.join('')) };
  }
  return { from: 'group', place: Number(first), groups: others };
}
