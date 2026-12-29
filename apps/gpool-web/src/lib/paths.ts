export function localPath(value: string | undefined, fallback = '/'): string {
  return value?.startsWith('/') === true && !value.startsWith('//') ? value : fallback;
}
