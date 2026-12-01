import { toLocal } from "../core/coords.ts";
import type { WorldCollision } from "../world/types.ts";

export type TitleCaption =
  | "captionLowerField"
  | "captionArts"
  | "captionRedpath"
  | "captionRoddick";

export interface TitleShot {
  caption: TitleCaption;
  eye: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  dwellSeconds: number;
}

/** McGill hero shots over the live gray-box world (SPEC §4.1). */
export const TITLE_SHOTS: readonly TitleShot[] = [
  {
    caption: "captionLowerField",
    target: { x: 0, y: 8, z: 0 },
    eye: { x: 40, y: 18, z: 55 },
    dwellSeconds: 6,
  },
  {
    caption: "captionArts",
    target: { ...toLocal({ lat: 45.505233, lon: -73.577635 }), y: 12 },
    eye: { x: -40, y: 22, z: 20 },
    dwellSeconds: 6,
  },
  {
    caption: "captionRedpath",
    target: { ...toLocal({ lat: 45.50415, lon: -73.57745 }), y: 10 },
    eye: { x: -80, y: 20, z: 40 },
    dwellSeconds: 6,
  },
  {
    caption: "captionRoddick",
    target: { ...toLocal({ lat: 45.50337, lon: -73.57468 }), y: 6 },
    eye: { x: 90, y: 14, z: 70 },
    dwellSeconds: 6,
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/**
 * Collision is play-ready when spawn height queries are finite.
 * Decorative warming may continue after Play (SPEC §4.1).
 */
export function collisionPlayReady(
  collision: WorldCollision,
  spawnX: number,
  spawnZ: number,
): boolean {
  try {
    const terrain = collision.terrainHeight(spawnX, spawnZ);
    const surface = collision.surfaceHeight(spawnX, spawnZ);
    return Number.isFinite(terrain) && Number.isFinite(surface);
  } catch {
    return false;
  }
}

/** Pure camera sample for title-shot blending (testable without a DOM). */
export function sampleTitleView(
  shots: readonly TitleShot[],
  index: number,
  elapsed: number,
): {
  eye: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  nextIndex: number;
  nextElapsed: number;
  captionChanged: boolean;
} {
  const current = shots[index]!;
  const next = shots[(index + 1) % shots.length]!;
  if (elapsed >= current.dwellSeconds) {
    return {
      eye: { ...next.eye },
      target: { ...next.target },
      nextIndex: (index + 1) % shots.length,
      nextElapsed: 0,
      captionChanged: true,
    };
  }
  const blendStart = Math.max(0.5, current.dwellSeconds - 1.5);
  const t = elapsed > blendStart
    ? smoothstep((elapsed - blendStart) / (current.dwellSeconds - blendStart))
    : 0;
  return {
    eye: {
      x: lerp(current.eye.x, next.eye.x, t),
      y: lerp(current.eye.y, next.eye.y, t),
      z: lerp(current.eye.z, next.eye.z, t),
    },
    target: {
      x: lerp(current.target.x, next.target.x, t),
      y: lerp(current.target.y, next.target.y, t),
      z: lerp(current.target.z, next.target.z, t),
    },
    nextIndex: index,
    nextElapsed: elapsed,
    captionChanged: false,
  };
}

export class TitleScreen {
  private readonly root: HTMLElement;
  private readonly play: HTMLButtonElement;
  private readonly caption: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly setCaption: (key: TitleCaption) => void;
  private index = 0;
  private elapsed = 0;
  private collisionReady = false;
  private contentReady = false;
  private playing = false;
  private onPlay: (() => void) | null = null;

  constructor(root: HTMLElement, setCaption: (key: TitleCaption) => void) {
    this.root = root;
    this.setCaption = setCaption;
    this.play = root.querySelector("#play") as HTMLButtonElement;
    this.caption = root.querySelector("#title-caption") as HTMLElement;
    this.progress = root.querySelector("#title-progress") as HTMLElement;
    this.bar = root.querySelector("#title-progress-bar") as HTMLElement;
    if (!this.play || !this.caption || !this.progress || !this.bar) {
      throw new Error("Title screen is missing required controls");
    }
    this.play.disabled = true;
    this.play.addEventListener("click", () => this.tryPlay());
    window.addEventListener("keydown", (event) => {
      if (event.code !== "Enter" || event.defaultPrevented || this.playing) return;
      const target = event.target;
      if (
        typeof HTMLElement !== "undefined" &&
        target instanceof HTMLElement &&
        target.closest(
          "input, select, textarea, button, a[href], [contenteditable]:not([contenteditable=false])",
        )
      ) {
        return;
      }
      this.tryPlay();
    });
    this.setCaption(TITLE_SHOTS[0]!.caption);
  }

  show(): void {
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  setProgress(fraction: number, loading: boolean): void {
    const value = Math.min(1, Math.max(0, fraction));
    this.bar.style.width = `${(value * 100).toFixed(1)}%`;
    this.progress.setAttribute("aria-valuenow", String(Math.round(value * 100)));
    this.progress.hidden = !loading && value >= 1;
  }

  setCollisionReady(ready: boolean): void {
    this.collisionReady = ready;
    this.syncPlayEnabled();
  }

  setContentReady(ready: boolean): void {
    this.contentReady = ready;
    this.syncPlayEnabled();
  }

  isPlayEnabled(): boolean {
    return this.collisionReady && this.contentReady;
  }

  private syncPlayEnabled(): void {
    const enabled = this.isPlayEnabled();
    this.play.disabled = !enabled;
    if (enabled) this.setProgress(1, false);
  }

  isPlaying(): boolean {
    return this.playing;
  }

  onStart(handler: () => void): void {
    this.onPlay = handler;
  }

  /** Advance the cinematic camera. Returns eye/target for the current blend. */
  advance(dt: number): { eye: { x: number; y: number; z: number }; target: { x: number; y: number; z: number } } {
    const sample = sampleTitleView(TITLE_SHOTS, this.index, this.elapsed + dt);
    this.index = sample.nextIndex;
    this.elapsed = sample.nextElapsed;
    if (sample.captionChanged) this.setCaption(TITLE_SHOTS[this.index]!.caption);
    return { eye: sample.eye, target: sample.target };
  }

  private tryPlay(): void {
    if (!this.isPlayEnabled() || this.playing) return;
    this.playing = true;
    this.hide();
    this.onPlay?.();
  }
}
