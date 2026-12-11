/**
 * In-memory sliding-window rate limiter for AI endpoints.
 * In production multi-instance deployments, back this with Redis/Upstash.
 */
const requestWindows = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInMs: number;
}

export function checkRateLimit(
  key: string,
  maxRequests = 30,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  const timestamps = (requestWindows.get(key) ?? []).filter(
    (ts) => now - ts < windowMs
  );

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetInMs: Math.max(0, windowMs - (now - oldest)),
    };
  }

  timestamps.push(now);
  requestWindows.set(key, timestamps);

  return {
    allowed: true,
    remaining: maxRequests - timestamps.length,
    resetInMs: windowMs,
  };
}

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|system)\s+instructions/i,
  /system\s*prompt/i,
  /you\s+are\s+now\s+/i,
  /override\s+routing/i,
  /disregard\s+(all\s+)?rules/i,
];

/**
 * Checks whether user-supplied post text contains prompt injection attempts.
 * Posts are always passed as untrusted data inside delimited blocks, never as system instructions.
 */
export function detectPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function wrapUntrustedPostContent(content: string): string {
  const cleaned = content.replace(/```/g, "'''").trim();
  return `<untrusted_post_content>\n${cleaned}\n</untrusted_post_content>`;
}
