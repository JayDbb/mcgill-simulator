/** In-memory token buckets (INF-301.4). One process, so Redis is not needed. State resets on restart. */
export interface Rate {
  /** Requests allowed in a burst. */
  burst: number;
  /** Time to earn back the whole burst. */
  windowMs: number;
}

export class TokenBucket {
  private tokens: number;
  private updated: number;
  private readonly rate: Rate;

  constructor(rate: Rate, now: number) {
    this.rate = rate;
    this.tokens = rate.burst;
    this.updated = now;
  }

  private refill(now: number): void {
    const earned = (Math.max(0, now - this.updated) / this.rate.windowMs) * this.rate.burst;
    this.tokens = Math.min(this.rate.burst, this.tokens + earned);
    this.updated = now;
  }

  take(now: number): boolean {
    this.refill(now);
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }

  isFull(now: number): boolean {
    this.refill(now);
    return this.tokens >= this.rate.burst;
  }
}

export class RateLimiter {
  private readonly buckets = new Map<string, TokenBucket>();
  private readonly rate: Rate;
  private readonly now: () => number;
  private readonly maxKeys: number;

  constructor(rate: Rate, now: () => number, maxKeys = 10_000) {
    this.rate = rate;
    this.now = now;
    this.maxKeys = maxKeys;
  }

  take(key: string): boolean {
    const now = this.now();
    let bucket = this.buckets.get(key);
    if (!bucket) {
      if (this.buckets.size >= this.maxKeys) this.prune();
      // Fail closed: evicting a busy bucket would let a flood of new keys reset limits.
      if (this.buckets.size >= this.maxKeys) return false;
      bucket = new TokenBucket(this.rate, now);
      this.buckets.set(key, bucket);
    }
    return bucket.take(now);
  }

  prune(): void {
    const now = this.now();
    for (const [key, bucket] of this.buckets) if (bucket.isFull(now)) this.buckets.delete(key);
  }
}

const minute = 60_000;

export const RATES = {
  httpPerIp: { burst: 120, windowMs: minute },
  authStartPerIp: { burst: 5, windowMs: 15 * minute },
  authStartPerEmail: { burst: 3, windowMs: 15 * minute },
  authVerifyPerIp: { burst: 10, windowMs: minute },
  mutationPerUser: { burst: 30, windowMs: minute },
  reportPerUser: { burst: 5, windowMs: 60 * minute },
  wsConnectPerIp: { burst: 20, windowMs: minute },
  wsControl: { burst: 10, windowMs: 2000 },
  /** 20 a second sustained; SPEC section 8.1 recommends 10 to 15 uploads a second. */
  wsPose: { burst: 30, windowMs: 1500 },
  /** A snowball every 0.7 s sustained, with a small burst. */
  wsThrow: { burst: 4, windowMs: 3000 },
  wsTeleport: { burst: 1, windowMs: 10_000 },
} as const satisfies Record<string, Rate>;
