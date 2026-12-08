interface ErrorWithCode {
  code?: string;
  cause?: ErrorWithCode;
}

export function isUniqueViolation(error: unknown): boolean {
  const candidate = error as ErrorWithCode | null;
  if (!candidate) {
    return false;
  }

  return candidate.code === '23505' || candidate.cause?.code === '23505';
}

