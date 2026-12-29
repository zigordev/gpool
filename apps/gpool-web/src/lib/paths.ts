export function localPath(value: string | null | undefined, fallback = '/'): string {
  return value?.startsWith('/') === true && !value.startsWith('//') ? value : fallback;
}

export function withNext(path: string, next: string): string {
  return next === '/' ? path : `${path}?next=${encodeURIComponent(next)}`;
}
