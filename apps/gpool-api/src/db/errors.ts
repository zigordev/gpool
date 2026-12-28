interface Violation {
  readonly code?: unknown;
  readonly constraint?: unknown;
}

const uniqueViolation = '23505';
const foreignKeyViolation = '23503';

function breaks(error: unknown, violation: string, constraint: string): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const { code, constraint: broken } = (error.cause ?? error) as Violation;
  return code === violation && broken === constraint;
}

export function breaksUnique(error: unknown, constraint: string): boolean {
  return breaks(error, uniqueViolation, constraint);
}

export function breaksReference(error: unknown, constraint: string): boolean {
  return breaks(error, foreignKeyViolation, constraint);
}
