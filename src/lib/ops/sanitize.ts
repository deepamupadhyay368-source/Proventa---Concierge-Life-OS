/**
 * PROVENTA — Operational Sanitization & Bounded Backoff Utilities
 *
 * Ensures logs, job errors, and operational alerts never expose secrets,
 * connection strings, tokens, email addresses, or phone numbers.
 */

const SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/postgres(?:ql)?:\/\/[^\s'"]+/gi, '[REDACTED_DATABASE_URL]'],
  [/rediss?:\/\/[^\s'"]+/gi, '[REDACTED_REDIS_URL]'],
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]'],
  [/\b(?:sk|pk|rzp|whsec|ghp|xox[baprs])_[A-Za-z0-9_-]{8,}\b/gi, '[REDACTED_SECRET]'],
  [/\bAGE-SECRET-KEY-[A-Z0-9]+\b/gi, '[REDACTED_AGE_KEY]'],
  [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]'],
  [/\+?\d[\d\s-]{8,}\d\b/g, '[REDACTED_PHONE]'],
];

export function sanitizeOperationalText(input: unknown, maxLength = 500): string {
  const raw =
    input instanceof Error
      ? `${input.name}: ${input.message}`
      : typeof input === 'string'
        ? input
        : String(input ?? '');

  let cleaned = raw;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    cleaned = cleaned.replace(pattern, replacement);
  }
  return cleaned.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Bounded exponential backoff with deterministic cap and optional jitter.
 * Never returns unbounded retry delays.
 */
export function computeBoundedBackoffMs(
  attempt: number,
  options?: { baseMs?: number; maxMs?: number; jitterRatio?: number }
): number {
  const baseMs = Math.max(50, options?.baseMs ?? 1_000);
  const maxMs = Math.max(baseMs, options?.maxMs ?? 5 * 60 * 1_000); // default 5 min cap
  const jitterRatio = Math.min(Math.max(options?.jitterRatio ?? 0.2, 0), 0.5);
  const exponent = Math.max(0, Math.min(attempt - 1, 16));
  const rawDelay = Math.min(baseMs * Math.pow(2, exponent), maxMs);
  const jitter = Math.floor(rawDelay * jitterRatio * Math.random());
  return Math.min(rawDelay + jitter, maxMs);
}

/**
 * Strict JSON payload size guard (default 64 KB) to prevent resource exhaustion.
 */
export function assertBoundedJsonPayload(
  payload: unknown,
  maxBytes = 64 * 1024
): Record<string, unknown> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Payload must be a plain JSON object');
  }
  const serialized = JSON.stringify(payload);
  const byteLength = new TextEncoder().encode(serialized).length;
  if (byteLength > maxBytes) {
    throw new Error(`Payload exceeds maximum allowed size (${byteLength} > ${maxBytes} bytes)`);
  }
  return JSON.parse(serialized) as Record<string, unknown>;
}
