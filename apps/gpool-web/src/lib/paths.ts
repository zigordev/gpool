export type AddressValue = string | readonly string[] | undefined;

const thisSite = 'https://this-site.invalid';

function readAsBrowser(value: string): URL | null {
  try {
    return new URL(value, thisSite);
  } catch {
    return null;
  }
}

export function localPath(value: AddressValue | null, fallback = '/'): string {
  const url = typeof value === 'string' && value.startsWith('/') ? readAsBrowser(value) : null;
  if (url?.origin !== thisSite || url.pathname.startsWith('//')) {
    return fallback;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export function withNext(path: string, next: string): string {
  return next === '/' ? path : `${path}?next=${encodeURIComponent(next)}`;
}
