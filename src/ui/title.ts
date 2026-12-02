import { toLocal } from "../core/coords.ts";
import { POSES } from "../render/poses.ts";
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
const ARTS = toLocal({ lat: 45.505233, lon: -73.577635 });
const REDPATH = toLocal({ lat: 45.50415, lon: -73.57745 });
/** FEAT-215.12: same composition as POSES.gates — eye on Sherbrooke, looking up the avenue at the colonnades. */
const GATES = POSES.gates!;

/** Look-at and eye points are authored in open air (verified against the real pack). */
export const TITLE_SHOTS: readonly TitleShot[] = [
  {
    caption: "captionLowerField",
    target: { x: 0, y: 8, z: 0 },
    eye: { x: 25, y: 22, z: 70 },
    dwellSeconds: 6,
  },
  {
    caption: "captionArts",
    // South-east of the Arts Building toward Lower Field.
    target: { x: ARTS.x + 35, y: 10, z: ARTS.z + 45 },
    eye: { x: ARTS.x + 90, y: 24, z: ARTS.z + 110 },
    dwellSeconds: 6,
  },
  {
    caption: "captionRedpath",
    target: { x: REDPATH.x + 60, y: 12, z: REDPATH.z + 40 },
    eye: { x: REDPATH.x + 80, y: 22, z: REDPATH.z + 20 },
    dwellSeconds: 6,
  },
  {
    caption: "captionRoddick",
    // Approximate y until titleShotsForWorld places them on terrain.
    eye: { x: GATES.eye.x, y: GATES.eye.height + 8, z: GATES.eye.z },
    target: { x: GATES.target.x, y: GATES.target.height + 8, z: GATES.target.z },
    dwellSeconds: 6,
  },
];

/** Open on the same terrain-relative composition used for the signature vista review. */
export function titleShotsForWorld(collision: WorldCollision): readonly TitleShot[] {
  const place = ({ x, z, height }: { x: number; z: number; height: number }) => ({
    x,
    y: collision.terrainHeight(x, z) + height,
    z,
  });
  const vista = POSES.vista!;
  const gates = POSES.gates!;
  return [
    { ...TITLE_SHOTS[0]!, eye: place(vista.eye), target: place(vista.target) },
    TITLE_SHOTS[1]!,
    TITLE_SHOTS[2]!,
    // FEAT-215.12: caption Roddick Gates only while the camera shows the colonnades.
    { ...TITLE_SHOTS[3]!, eye: place(gates.eye), target: place(gates.target) },
  ];
}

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

/** True when the sample sits under a solid roof (sky-down hit above the eye). */
export function pointUnderSolid(
  collision: WorldCollision,
  x: number,
  y: number,
  z: number,
): boolean {
  const terrain = collision.terrainHeight(x, z);
  const hit = collision.raycast({ x, y: Math.max(y, terrain) + 80, z }, { x: 0, y: -1, z: 0 }, 100);
  if (hit === null) return false;
  // A roof below the eye is outdoor air; only a hit above the eye means inside.
  return hit.point.y > y + 0.05 && hit.point.y > terrain + 0.5;
}

/**
 * Keep the title eye outside walls and above terrain (UX-101.9).
 * Outdoor authored eyes stay put; eyes under solids lift above the roof,
 * then walk toward Lower Field only as a last resort.
 */
export function clearTitleEye(
  collision: WorldCollision,
  _target: { x: number; y: number; z: number },
  eye: { x: number; y: number; z: number },
): { x: number; y: number; z: number } {
  const x = eye.x;
  const z = eye.z;
  let y = Math.max(eye.y, collision.terrainHeight(x, z) + 2);
  if (!pointUnderSolid(collision, x, y, z)) {
    return { x, y, z };
  }
  const skyY = Math.max(y, collision.terrainHeight(x, z)) + 80;
  const roof = collision.raycast({ x, y: skyY, z }, { x: 0, y: -1, z: 0 }, 100);
  if (roof) {
    y = roof.point.y + 2.5;
    if (!pointUnderSolid(collision, x, y, z)) {
      return { x, y, z };
    }
  }
  const anchor = { x: 0, y: 36, z: 70 };
  for (let step = 1; step <= 16; step++) {
    const t = step / 16;
    const cx = x + (anchor.x - x) * t;
    const cz = z + (anchor.z - z) * t;
    const cy = Math.max(y, anchor.y, collision.terrainHeight(cx, cz) + 2);
    if (!pointUnderSolid(collision, cx, cy, cz)) {
      return { x: cx, y: cy, z: cz };
    }
  }
  return {
    x: anchor.x,
    y: Math.max(anchor.y, collision.terrainHeight(anchor.x, anchor.z) + 2),
    z: anchor.z,
  };
}

/** Pure camera sample for title-shot blending (testable without a DOM). */
export function sampleTitleView(
  shots: readonly TitleShot[],
  index: number,
  elapsed: number,
  collision?: WorldCollision,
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
    const target = { ...next.target };
    const eye = collision ? clearTitleEye(collision, target, next.eye) : { ...next.eye };
    return {
      eye,
      target,
      nextIndex: (index + 1) % shots.length,
      nextElapsed: 0,
      captionChanged: true,
    };
  }
  const blendStart = Math.max(0.5, current.dwellSeconds - 1.5);
  const t = elapsed > blendStart
    ? smoothstep((elapsed - blendStart) / (current.dwellSeconds - blendStart))
    : 0;
  const target = {
    x: lerp(current.target.x, next.target.x, t),
    y: lerp(current.target.y, next.target.y, t),
    z: lerp(current.target.z, next.target.z, t),
  };
  const wanted = {
    x: lerp(current.eye.x, next.eye.x, t),
    y: lerp(current.eye.y, next.eye.y, t),
    z: lerp(current.eye.z, next.eye.z, t),
  };
  return {
    eye: collision ? clearTitleEye(collision, target, wanted) : wanted,
    target,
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
  private collision: WorldCollision | null = null;
  private shots = TITLE_SHOTS;
  private index = 0;
  private elapsed = 0;
  private collisionReady = false;
  private contentReady = false;
  private playing = false;
  private bootLeft = false;
  private onPlay: (() => void) | null = null;

  constructor(root: HTMLElement, setCaption: (key: TitleCaption) => void) {
    this.root = root;
    this.setCaption = setCaption;
    this.play = root.querySelector("#play") as HTMLButtonElement;
    this.caption = root.querySelector("#title-caption") as HTMLElement;
    this.progress = document.getElementById("title-progress") as HTMLElement;
    this.bar = document.getElementById("title-progress-bar") as HTMLElement;
    if (!this.play || !this.caption || !this.progress || !this.bar) {
      throw new Error("Title screen is missing required controls");
    }
    this.play.disabled = true;
    this.play.addEventListener("click", () => this.tryPlay());
    this.tourLink = document.getElementById("title-tour") as HTMLButtonElement | null;
    this.tourLink?.addEventListener("click", () => {
      if (!this.isPlayEnabled() || this.playing) return;
      this.tryPlay();
      this.onTour?.();
    });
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

  returnToMenu(): void {
    this.playing = false;
    this.index = 0;
    this.elapsed = 0;
    this.setCaption(this.shots[0]!.caption);
    this.show();
    this.play.focus();
  }

  setProgress(fraction: number, loading: boolean): void {
    const value = Math.min(1, Math.max(0, fraction));
    this.bar.style.width = `${(value * 100).toFixed(1)}%`;
    this.progress.setAttribute("aria-valuenow", String(Math.round(value * 100)));
    this.progress.hidden = !loading && value >= 1;
  }

  setCollision(collision: WorldCollision): void {
    this.collision = collision;
    this.shots = titleShotsForWorld(collision);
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
    if (this.tourLink) this.tourLink.disabled = !enabled;
    if (enabled) this.leaveBoot();
  }

  /** Move the wordmark down into the title and fade the loading background. */
  private leaveBoot(): void {
    if (this.bootLeft) return;
    this.bootLeft = true;
    this.bar.style.width = "100%";
    this.progress.setAttribute("aria-valuenow", "100");
    const boot = document.getElementById("boot");
    const word = document.getElementById("title-lockup");
    let ghost: HTMLElement | null = null;
    const reduced = document.documentElement.classList.contains("reduced-motion")
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finish = (): void => {
      ghost?.remove();
      ghost = null;
      if (boot) boot.hidden = true;
      this.progress.hidden = true;
      document.documentElement.classList.remove("is-booting", "is-revealing");
      if (!word) return;
      word.style.position = "";
      word.style.zIndex = "";
      word.style.left = "";
      word.style.top = "";
      word.style.width = "";
      word.style.margin = "";
      word.style.transform = "";
      word.style.transformOrigin = "";
      word.style.willChange = "";
      word.style.transition = "";
    };
    if (reduced || !boot || !word) {
      document.documentElement.classList.remove("is-booting");
      finish();
      return;
    }
    const from = word.getBoundingClientRect();
    const painted = getComputedStyle(word);
    // Hold the centered title with inline styles before the boot class lets go,
    // so it cannot flash into its resting place between frames.
    word.style.position = "fixed";
    word.style.zIndex = "27";
    word.style.margin = "0";
    word.style.left = painted.left;
    word.style.top = painted.top;
    word.style.width = painted.width;
    word.style.transform = painted.transform;
    word.style.transformOrigin = "center center";
    ghost = word.cloneNode(true) as HTMLElement;
    ghost.removeAttribute("id");
    for (const node of ghost.querySelectorAll("[id]")) node.removeAttribute("id");
    ghost.style.cssText = "visibility:hidden";
    word.after(ghost);
    document.documentElement.classList.remove("is-booting");
    document.documentElement.classList.add("is-revealing");
    const to = ghost.getBoundingClientRect();
    const scale = to.width > 0 ? from.width / to.width : 1;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const start = `translate(${dx}px, ${dy}px) scale(${scale})`;
    const easing = "cubic-bezier(0.4, 0, 0.2, 1)";
    word.style.left = `${to.left}px`;
    word.style.top = `${to.top}px`;
    word.style.width = `${to.width}px`;
    word.style.transformOrigin = "center center";
    word.style.willChange = "transform";
    word.style.transform = start;
    boot.classList.add("is-leaving");
    const motion = word.animate(
      [{ transform: start }, { transform: "translate(0px, 0px) scale(1)" }],
      { duration: 1700, easing, fill: "both" },
    );
    const fade = boot.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1700, easing, fill: "both" });
    motion.pause();
    fade.pause();
    motion.currentTime = 0;
    fade.currentTime = 0;
    const timer = window.setTimeout(finish, 1900);
    motion.onfinish = () => {
      window.clearTimeout(timer);
      finish();
    };
    window.requestAnimationFrame(() => {
      motion.play();
      fade.play();
    });
  }

  private tourLink: HTMLButtonElement | null = null;
  private onTour: (() => void) | null = null;

  isPlaying(): boolean {
    return this.playing;
  }

  /** The secondary title link: runs after the campus is entered. */
  onTourLink(handler: () => void): void {
    this.onTour = handler;
  }

  onStart(handler: () => void): void {
    this.onPlay = handler;
  }

  /** Advance the cinematic camera. Returns eye/target for the current blend. */
  advance(dt: number, reducedMotion = false): { eye: { x: number; y: number; z: number }; target: { x: number; y: number; z: number } } {
    const sample = sampleTitleView(this.shots, this.index, reducedMotion ? this.elapsed : this.elapsed + dt, this.collision ?? undefined);
    this.index = sample.nextIndex;
    this.elapsed = sample.nextElapsed;
    if (sample.captionChanged) this.setCaption(this.shots[this.index]!.caption);
    return { eye: sample.eye, target: sample.target };
  }

  private tryPlay(): void {
    if (!this.isPlayEnabled() || this.playing) return;
    this.playing = true;
    this.hide();
    // Leave the Enter Campus button so arrow keys reach movement (UX-203).
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.onPlay?.();
  }
}
