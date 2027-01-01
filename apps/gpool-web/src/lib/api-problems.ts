const passing = new Set([408, 429]);

function partOf(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null ? Reflect.get(value, name) : undefined;
}

export function problemCode(error: unknown): string | undefined {
  const code = partOf(error, 'code');
  return typeof code === 'string' ? code : undefined;
}

function firstField(error: unknown): unknown {
  const errors = partOf(partOf(error, 'params'), 'errors');
  return Array.isArray(errors) ? errors[0] : undefined;
}

export function fieldCode(error: unknown): string | undefined {
  return problemCode(firstField(error));
}

export function isAbout(error: unknown, part: string): boolean {
  const pointer = partOf(firstField(error), 'pointer');
  return typeof pointer === 'string' && `${pointer}/`.startsWith(`/${part}/`);
}

export function isRefusal(error: unknown): boolean {
  const status = partOf(error, 'status');
  return typeof status === 'number' && status >= 400 && status < 500 && !passing.has(status);
}
