/**
 * The snowman builder (FEAT-225): the state between the rules (snowmanLogic.ts) and the game. Roll snow by
 * walking, set a ball down, dress a snowman, knock it down. Winter only; the snowmen stay in this browser.
 */
import type { Bilingual, FeatureContext } from "../features/registry.ts";
import type { StorageGetter } from "../ui/passport/store.ts";
import {
  ACCESSORIES, dressNext, MAX_BALLS, meltStep, newSnowman, nearestSnowman, nextId, ROLL, rollGrowth, SITE_GAP, SITE_RADIUS,
  stackBall, withSnowman, type Snowman,
} from "./snowmanLogic.ts";
import type { RollTrail } from "./rollTrail.ts";
import { browserStorage, loadSnowmen, saveSnowmen } from "./store.ts";
import { winterEnglish, winterFrench, type WinterMessage } from "./strings.ts";

export interface SnowmanHost {
  /** Feet position, metres. */
  player(): { x: number; y: number; z: number };
  /** Surface height at a spot, standing at height `y`. */
  groundAt(x: number, z: number, y: number): number;
  /** Key names for the prompts, as the player has bound them. */
  keys(): { interact: string; menu: string };
  reducedMotion(): boolean;
  storage?: StorageGetter;
  /** Where a rolled ball leaves its clean strip in the snow (drawn by rollTrailLayer.ts). */
  trail?: RollTrail;
}

/** One line in both languages, `{name}` filled from `values`. */
export function say(key: WinterMessage, values: Record<string, string | Bilingual> = {}): Bilingual {
  const fill = (text: string, lang: "en" | "fr"): string =>
    text.replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = values[name];
      return value === undefined ? match : typeof value === "string" ? value : value[lang];
    });
  return { en: fill(winterEnglish[key], "en"), fr: fill(winterFrench[key], "fr") };
}

const ACCESSORY_NAME: Record<(typeof ACCESSORIES)[number], WinterMessage> = {
  carrot: "wfCarrot", scarf: "wfScarf", buttons: "wfButtons", hat: "wfHat",
};
const NOTE_MS = 3500;
/** A single frame that moved farther than this was a teleport, not a roll. */
const TELEPORT = 4;

export class Snowmen {
  private list: Snowman[];
  private radius: number | null = null;
  private lastX = 0;
  private lastZ = 0;
  private haveLast = false;
  /** Unit direction of the last real movement; a new snowman goes ahead of the player. */
  private dir = { x: 0, z: -1 };
  private winter = false;
  private melt = 0;
  private note: { text: Bilingual; until: number } | null = null;
  private now = 0;
  private readonly host: SnowmanHost;

  constructor(host: SnowmanHost) {
    this.host = host;
    this.list = loadSnowmen(host.storage ?? browserStorage);
  }

  snowmen(): readonly Snowman[] {
    return this.list;
  }

  /** The rolled ball's radius while rolling, else null. */
  rolling(): number | null {
    return this.radius;
  }

  /** 1 in winter, easing to 0 in the other seasons (the snowmen melt away and come back). */
  meltFactor(): number {
    return this.melt;
  }

  /** Where the rolled ball is drawn: ahead of the player along their last direction. */
  rollSpot(): { x: number; y: number; z: number; r: number } | null {
    if (this.radius === null) return null;
    const p = this.host.player();
    const ahead = this.radius + 0.5;
    const x = p.x + this.dir.x * ahead;
    const z = p.z + this.dir.z * ahead;
    return { x, y: this.host.groundAt(x, z, p.y), z, r: this.radius };
  }

  /** Where it is winter and the player is on foot: the only place any of this works. */
  offered(ctx: FeatureContext): boolean {
    return ctx.season === "winter" && ctx.onFoot;
  }

  /** The snowman within reach of the player, if any. */
  near(x: number, z: number, accept?: (s: Snowman) => boolean): Snowman | null {
    return nearestSnowman(this.list, x, z, SITE_RADIUS, accept);
  }

  nearPlayer(): Snowman | null {
    const p = this.host.player();
    return this.near(p.x, p.z);
  }

  /** An unfinished snowman within reach: the key would stack a ball on it. */
  nearUnfinished(): boolean {
    const near = this.nearPlayer();
    return near !== null && near.balls.length < MAX_BALLS;
  }

  /** Per frame: growth while walking, melt, and the note timeout. */
  update(dt: number, ctx: FeatureContext): void {
    this.now = ctx.now;
    this.winter = ctx.season === "winter";
    this.melt = meltStep(this.melt, this.winter, dt, this.host.reducedMotion());
    if (!this.winter) this.radius = null;
    const moved = this.haveLast ? Math.hypot(ctx.x - this.lastX, ctx.z - this.lastZ) : 0;
    if (moved > 0.02 && moved < TELEPORT) {
      this.dir = { x: (ctx.x - this.lastX) / moved, z: (ctx.z - this.lastZ) / moved };
      if (this.radius !== null && ctx.onFoot) this.radius = rollGrowth(this.radius, moved);
    }
    this.lastX = ctx.x;
    this.lastZ = ctx.z;
    this.haveLast = true;
    if (this.note && ctx.now > this.note.until) this.note = null;
    const ball = this.rollSpot();
    this.host.trail?.step(ball && ctx.onFoot ? { x: ball.x, z: ball.z, radius: ball.r } : null, dt);
  }

  start(): void {
    if (this.radius === null) this.radius = ROLL.start;
  }

  /** Sets the rolled ball down on the nearest unfinished snowman, or starts a new one ahead of the player. */
  place(): void {
    if (this.radius === null) return;
    const p = this.host.player();
    const rolled = this.radius;
    const site = this.near(p.x, p.z, (s) => s.balls.length < MAX_BALLS);
    let snowman: Snowman | null;
    if (site) {
      snowman = stackBall(site, rolled);
    } else {
      const x = p.x + this.dir.x * (rolled + SITE_GAP);
      const z = p.z + this.dir.z * (rolled + SITE_GAP);
      const base = newSnowman(nextId(this.list), x, this.host.groundAt(x, z, p.y), z, Math.atan2(p.x - x, p.z - z));
      snowman = stackBall(base, rolled);
    }
    this.radius = null;
    if (!snowman) return;
    this.commit(snowman);
    this.say("wfPlaced", { n: String(snowman.balls.length) });
  }

  /** The E key: roll, or set the ball down. */
  press(): void {
    if (this.radius === null) this.start();
    else this.place();
  }

  /** Puts the next thing from the palette on the nearest snowman, or takes everything off once all are on. */
  dress(): void {
    const target = this.nearPlayer();
    if (!target) return;
    const result = dressNext(target);
    if (!result) {
      this.say("wfNeedHead");
      return;
    }
    this.commit(result.snowman);
    if (result.added) {
      const name = ACCESSORY_NAME[result.added];
      this.say("wfAdded", { item: { en: winterEnglish[name], fr: winterFrench[name] } });
    }
    else this.say("wfCleared");
  }

  knock(): void {
    const target = this.nearPlayer();
    if (!target) return;
    this.list = this.list.filter((s) => s.id !== target.id);
    saveSnowmen(this.list, this.host.storage ?? browserStorage);
    this.say("wfKnocked");
  }

  /** The HUD line, or null to leave the game's own prompt (snowballs) in place. */
  prompt(): Bilingual | null {
    const keys = this.host.keys();
    if (this.radius !== null) return say("wfRolling", { ...keys, size: String(Math.round(this.radius * 200)) });
    if (this.note) return this.note.text;
    const near = this.nearPlayer();
    if (!near) return null;
    return say(near.balls.length < MAX_BALLS ? "wfStartMore" : "wfFinished", keys);
  }

  reset(): void {
    this.radius = null;
    this.haveLast = false;
  }

  private commit(snowman: Snowman): void {
    this.list = withSnowman(this.list, snowman);
    saveSnowmen(this.list, this.host.storage ?? browserStorage);
  }

  private say(key: WinterMessage, values: Record<string, string | Bilingual> = {}): void {
    this.note = { text: say(key, values), until: this.now + NOTE_MS };
  }
}
