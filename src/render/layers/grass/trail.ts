/**
 * Remembers where feet and wheels have pressed the grass, so tracks stay behind and the blades
 * spring back. Pure: fed with the [x, z, strength] samples of `Look.setTreadSamples`.
 */
export const TREAD = {
  /** Stamps the shader reads; the oldest is replaced when all are in use. */
  stamps: 32,
  /** A contact this close to a fresh stamp renews it instead of adding one. */
  spacing: 0.4,
  /** Seconds until pressed grass stands again; it holds fully for the first `hold`. */
  recover: 7,
  hold: 2,
  /** Reach of one contact in metres. */
  radius: 0.6,
} as const;

interface Stamp {
  x: number;
  z: number;
  strength: number;
  age: number;
}

export class TreadTrail {
  /** [x, z, pressure, 0] per stamp, for a vec4 uniform array. Unused slots press nothing. */
  readonly data = new Float32Array(TREAD.stamps * 4);
  private stamps: Stamp[] = [];

  add(samples: ArrayLike<number>): void {
    for (let i = 0; i + 2 < samples.length; i += 3) {
      const [x, z, strength] = [samples[i]!, samples[i + 1]!, samples[i + 2]!];
      if (!(strength > 0) || !Number.isFinite(x) || !Number.isFinite(z)) continue;
      const near = this.stamps.find((s) => Math.hypot(s.x - x, s.z - z) < TREAD.spacing);
      if (near) {
        near.age = 0;
        near.strength = Math.max(near.strength, Math.min(1, strength));
      } else {
        if (this.stamps.length >= TREAD.stamps) {
          const oldest = this.stamps.reduce((a, b) => (b.age > a.age ? b : a));
          this.stamps.splice(this.stamps.indexOf(oldest), 1);
        }
        this.stamps.push({ x, z, strength: Math.min(1, strength), age: 0 });
      }
    }
  }

  step(dt: number): void {
    for (const stamp of this.stamps) stamp.age += dt;
    this.stamps = this.stamps.filter((stamp) => stamp.age < TREAD.recover);
    this.data.fill(0);
    this.stamps.forEach((stamp, i) => {
      const left = Math.min(1, (TREAD.recover - stamp.age) / (TREAD.recover - TREAD.hold));
      // A slow bike or a walk still flattens grass clearly.
      this.data.set([stamp.x, stamp.z, Math.sqrt(stamp.strength) * left, 0], i * 4);
    });
  }

  clear(): void {
    this.stamps = [];
    this.data.fill(0);
  }

  get size(): number {
    return this.stamps.length;
  }
}
