/** One game: ten rounds, each timed from when its clue was shown. No DOM, so it can be tested directly. */
import type { Place } from "../wayfinding/places.ts";
import { pickRounds } from "./selection.ts";
import { ROUNDS, scoreRound } from "./scoring.ts";

export interface RoundResult {
  place: Place;
  distance: number;
  seconds: number;
  hint: boolean;
  points: number;
  skipped: boolean;
}

export class Session {
  private readonly places: Place[];
  private readonly done: RoundResult[] = [];
  private startedAt: number;
  private hintUsed = false;
  private pending: RoundResult | null = null;

  constructor(pool: readonly Place[], rng: () => number, nowMs: number, rounds = ROUNDS) {
    this.places = pickRounds(pool, rng, rounds);
    this.startedAt = nowMs;
  }

  total(): number {
    return this.places.length;
  }

  /** Zero-based number of the round in play, or just answered and not yet moved on from. */
  index(): number {
    return this.pending ? this.done.length - 1 : this.done.length;
  }

  /** Every round answered and moved on from. */
  finished(): boolean {
    return this.pending === null && this.done.length >= this.places.length;
  }

  /** The hidden place of the round in play. */
  current(): Place {
    return this.places[Math.min(this.index(), this.places.length - 1)]!;
  }

  results(): readonly RoundResult[] {
    return this.done;
  }

  score(): number {
    return this.done.reduce((sum, result) => sum + result.points, 0);
  }

  hinted(): boolean {
    return this.hintUsed;
  }

  /** Records that the text hint was looked at on a picture clue (it costs a fifth of the round). */
  useHint(): void {
    this.hintUsed = true;
  }

  /** Whether this round's answer has been given and the next not yet started. */
  answered(): boolean {
    return this.pending !== null;
  }

  guess(distance: number, nowMs: number): RoundResult {
    return this.close(distance, nowMs, false);
  }

  skip(nowMs: number): RoundResult {
    return this.close(Infinity, nowMs, true);
  }

  /** Starts the next round's clock. */
  next(nowMs: number): void {
    this.pending = null;
    this.hintUsed = false;
    this.startedAt = nowMs;
  }

  /** Seconds the current round has run. */
  elapsed(nowMs: number): number {
    return Math.max(0, (nowMs - this.startedAt) / 1000);
  }

  private close(distance: number, nowMs: number, skipped: boolean): RoundResult {
    if (this.pending) return this.pending;
    const seconds = this.elapsed(nowMs);
    const hint = this.hintUsed;
    const result: RoundResult = {
      place: this.current(), distance, seconds, hint, skipped,
      points: skipped ? 0 : scoreRound({ distance, seconds, hint }),
    };
    this.done.push(result);
    this.pending = result;
    return result;
  }
}
