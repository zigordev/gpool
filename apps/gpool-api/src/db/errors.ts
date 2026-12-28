interface Violation {
  readonly code?: unknown;
  readonly constraint?: unknown;
}

const uniqueViolation = '23505';

export function breaksUnique(error: unknown, constraint: string): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const { code, constraint: broken } = (error.cause ?? error) as Violation;
  return code === uniqueViolation && broken === constraint;
}
