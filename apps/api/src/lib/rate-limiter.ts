/**
 * Token-bucket rate limiter (in-memory, per-provider).
 * In production, replace with Redis-backed limiter.
 */

interface Bucket {
  tokens: number;
  maxTokens: number;
  refillRate: number; // tokens per second
  lastRefill: number;
}

const buckets = new Map<string, Bucket>();

const DEFAULT_LIMITS: Record<string, { maxTokens: number; refillRate: number }> = {
  anthropic: { maxTokens: 60, refillRate: 1 },   // 60 req/min
  openai: { maxTokens: 60, refillRate: 1 },
  google: { maxTokens: 60, refillRate: 1 },
  ollama: { maxTokens: 1000, refillRate: 100 },   // local, generous
};

function getBucket(provider: string): Bucket {
  let bucket = buckets.get(provider);
  if (!bucket) {
    const limits = DEFAULT_LIMITS[provider] || { maxTokens: 60, refillRate: 1 };
    bucket = { tokens: limits.maxTokens, maxTokens: limits.maxTokens, refillRate: limits.refillRate, lastRefill: Date.now() };
    buckets.set(provider, bucket);
  }
  return bucket;
}

function refill(bucket: Bucket) {
  const now = Date.now();
  const elapsed = (now - bucket.lastRefill) / 1000;
  bucket.tokens = Math.min(bucket.maxTokens, bucket.tokens + elapsed * bucket.refillRate);
  bucket.lastRefill = now;
}

export async function acquireToken(provider: string): Promise<void> {
  const bucket = getBucket(provider);
  refill(bucket);

  if (bucket.tokens < 1) {
    // Wait until a token is available
    const waitMs = ((1 - bucket.tokens) / bucket.refillRate) * 1000;
    await new Promise(r => setTimeout(r, Math.min(waitMs, 5000)));
    refill(bucket);
  }

  bucket.tokens -= 1;
}

export function getRateLimitStatus(provider: string) {
  const bucket = getBucket(provider);
  refill(bucket);
  return {
    provider,
    availableTokens: Math.floor(bucket.tokens),
    maxTokens: bucket.maxTokens,
    refillRate: bucket.refillRate,
  };
}

export function setRateLimit(provider: string, maxTokens: number, refillRate: number) {
  const bucket = getBucket(provider);
  bucket.maxTokens = maxTokens;
  bucket.refillRate = refillRate;
  bucket.tokens = Math.min(bucket.tokens, maxTokens);
}
