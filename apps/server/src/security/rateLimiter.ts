export class TokenBucketRateLimiter {
  private buckets = new Map<string, { tokens: number; lastRefill: number }>();

  constructor(
    private readonly capacity = 120,
    private readonly refillPerSecond = 20
  ) {}

  public consume(key: string, cost = 1): boolean {
    const now = Date.now();
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { tokens: this.capacity, lastRefill: now };
      this.buckets.set(key, bucket);
    }

    const elapsedSec = (now - bucket.lastRefill) / 1000;
    bucket.tokens = Math.min(this.capacity, bucket.tokens + elapsedSec * this.refillPerSecond);
    bucket.lastRefill = now;

    if (bucket.tokens < cost) {
      return false;
    }
    bucket.tokens -= cost;
    return true;
  }

  public prune() {
    const cutoff = Date.now() - 5 * 60 * 1000;
    for (const [k, v] of this.buckets.entries()) {
      if (v.lastRefill < cutoff) {
        this.buckets.delete(k);
      }
    }
  }
}
