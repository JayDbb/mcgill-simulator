/** Snowballs wherever there is snow, held to pack and let go to throw, and never silent about why not. */
import { describe, expect, it } from "vitest";
import { Activities } from "../src/activities/activities.ts";
import { makeSnowFeature } from "../src/activities/features.ts";
import { ballScale, packPower, SNOWBALL } from "../src/activities/snowball.ts";
import { snowToTake } from "../src/activities/snowSupply.ts";
import { activityEnglish, activityFrench } from "../src/activities/strings.ts";
import { OrbitCamera } from "../src/camera/orbit.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, type PlayerState } from "../src/player/controller.ts";
import { Input } from "../src/player/input.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

function key(target: EventTarget, type: "keydown" | "keyup", code: string): void {
  target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, key: code, repeat: false }));
}

function game() {
  const world = flatWorld();
  world.bounds = { minX: -300, minZ: -300, maxX: 300, maxZ: 300 };
  const collision = new FootprintCollision(world);
  const keys = new EventTarget();
  const input = new Input(keys as unknown as Window);
  const flags = { winter: false, snowing: false, ground: 0, canAct: true };
  const sounds: string[] = [];
  let player: PlayerState = createPlayer(collision, 0, 0, 0);
  const activities = new Activities({
    input, collision, bounds: world.bounds, orbit: new OrbitCamera(),
    t: (message) => activityEnglish[message],
    player: () => player,
    setPlayer: (state) => { player = state; },
    canAct: () => flags.canAct,
    winter: () => flags.winter,
    snowing: () => flags.snowing,
    groundSnow: () => flags.ground,
    sound: (kind) => sounds.push(kind),
    reducedMotion: () => false,
    sledBlocked: () => false,
  });
  const tick = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / FIXED_DT); i++) activities.stepSnow(player, FIXED_DT);
  };
  return { activities, keys, flags, tick, sounds, player: () => player };
}

describe("snow to take", () => {
  it("is there in winter, in snow weather and on snow-covered ground, and nowhere else", () => {
    expect(snowToTake({ winter: true, snowing: false, ground: 0 })).toBe(true);
    expect(snowToTake({ winter: false, snowing: true, ground: 0 })).toBe(true);
    expect(snowToTake({ winter: false, snowing: false, ground: 0.7 })).toBe(true);
    expect(snowToTake({ winter: false, snowing: false, ground: 0 })).toBe(false);
  });

  it("lets autumn with snow weather pack and throw, and autumn with clear weather not", () => {
    const g = game();
    expect(g.activities.snowOffered()).toBe(false);
    g.activities.primaryDown();
    expect(g.activities.snowState().hand).toBe("empty");
    g.flags.snowing = true;
    g.flags.ground = 0.7;
    expect(g.activities.snowOffered()).toBe(true);
    g.activities.primaryDown();
    expect(g.activities.snowState().hand).toBe("packing");
  });

  it("takes snow from the ground alone", () => {
    const g = game();
    g.flags.ground = 1;
    expect(g.activities.snowOffered()).toBe(true);
    g.flags.ground = 0;
    expect(g.activities.snowOffered()).toBe(false);
  });

  it("puts the ball away when the snow goes", () => {
    const g = game();
    g.flags.snowing = true;
    g.activities.primaryDown();
    g.tick(0.2);
    expect(g.activities.snowState().hand).toBe("packing");
    g.flags.snowing = false;
    g.tick(0.1);
    expect(g.activities.snowState().hand).toBe("empty");
  });
});

describe("hold to pack, release to throw", () => {
  const thrown = (g: ReturnType<typeof game>) => {
    g.tick(SNOWBALL.windupSeconds + 0.05);
    return g.activities.snowState().balls[0];
  };

  it("throws a small ball at once on a click", () => {
    const g = game();
    g.flags.snowing = true;
    g.activities.primaryDown();
    g.activities.primaryUp();
    expect(g.activities.snowState().hand).toBe("throwing");
    const ball = thrown(g)!;
    expect(ball).toBeDefined();
    expect(ball.power).toBeCloseTo(packPower(0), 5);
    expect(ball.power).toBeLessThan(0.4);
  });

  it("throws a weaker ball on an early release than on a full pack, and shows the ball growing", () => {
    const early = game();
    early.flags.snowing = true;
    early.activities.primaryDown();
    early.tick(0.35);
    expect(early.activities.snowState().hand).toBe("packing");
    expect(early.activities.prompt()).toBe(activityEnglish.snowHolding);
    early.activities.primaryUp();
    const weak = thrown(early)!;

    const full = game();
    full.flags.snowing = true;
    full.activities.primaryDown();
    full.tick(SNOWBALL.packSeconds + 0.3);
    expect(full.activities.snowState().hand).toBe("ready");
    full.activities.primaryUp();
    const strong = thrown(full)!;

    expect(strong.power).toBe(1);
    expect(weak.power).toBeGreaterThan(packPower(0));
    expect(weak.power).toBeLessThan(1);
    expect(Math.hypot(weak.velocity.x, weak.velocity.z)).toBeLessThan(Math.hypot(strong.velocity.x, strong.velocity.z));
    expect(ballScale(weak.power)).toBeLessThan(ballScale(1));
  });

  it("keeps packing with the hold and makes a soft sound at the start and the throw", () => {
    const g = game();
    g.flags.winter = true;
    g.activities.primaryDown();
    expect(g.sounds).toEqual(["pack"]);
    g.tick(0.3);
    g.activities.primaryUp();
    expect(g.sounds).toEqual(["pack", "throw"]);
  });

  it("throws on a held key let go, and keeps the old tap, tap protocol", () => {
    const held = game();
    held.flags.winter = true;
    key(held.keys, "keydown", "KeyC");
    held.tick(0.5);
    expect(held.activities.snowState().hand).toBe("packing");
    key(held.keys, "keyup", "KeyC");
    expect(held.activities.snowState().hand).toBe("throwing");
    expect(thrown(held)!.power).toBeCloseTo(packPower(0.5), 1);

    const tap = game();
    tap.flags.winter = true;
    key(tap.keys, "keydown", "KeyC");
    key(tap.keys, "keyup", "KeyC");
    expect(tap.activities.snowState().hand).toBe("packing");
    tap.tick(1);
    expect(tap.activities.snowState().hand).toBe("ready");
    key(tap.keys, "keydown", "KeyC");
    key(tap.keys, "keyup", "KeyC");
    expect(thrown(tap)!.power).toBe(1);
  });

  it("drops the ball when a panel opens during a hold", () => {
    const g = game();
    g.flags.winter = true;
    g.activities.primaryDown();
    g.tick(0.2);
    g.flags.canAct = false;
    g.tick(0.1);
    expect(g.activities.snowState().hand).toBe("empty");
  });
});

describe("never silent about why not", () => {
  it("shows the reason in both languages after a try, and offers Make it snow", () => {
    const g = game();
    let made = 0;
    const feature = makeSnowFeature(g.activities, () => { made++; });
    expect(g.activities.snowMissing()).toBe(true);
    expect(feature.available!({} as never)).toBe(true);
    expect(feature.prompt!({} as never)).toBeNull();
    key(g.keys, "keydown", "KeyC");
    key(g.keys, "keyup", "KeyC");
    expect(feature.prompt!({} as never)).toEqual({ en: activityEnglish.snowNone, fr: activityFrench.snowNone });
    expect(activityEnglish.snowNone).toBe("No snow here: snowballs need winter or snow weather");
    expect(activityFrench.snowNone).toContain("neige");
    expect(activityEnglish.snowMake).toBe("Make it snow");
    expect(activityFrench.snowMake).toBe("Faire neiger");
    feature.start();
    expect(made).toBe(1);
    g.tick(6);
    expect(feature.prompt!({} as never)).toBeNull();
    g.flags.snowing = true;
    expect(feature.available!({} as never)).toBe(false);
  });
});
