/** The activities against the real campus, and as the game drives them: keys, winter and prompts. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { Activities } from "../src/activities/activities.ts";
import { createSled, SLED, stepSled } from "../src/activities/sled.ts";
import { SNOWBALL } from "../src/activities/snowball.ts";
import { signPosition, SLED_SPOTS } from "../src/activities/spots.ts";
import { activityEnglish, activityFrench } from "../src/activities/strings.ts";
import { OrbitCamera } from "../src/camera/orbit.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { closestOnSegment } from "../src/core/geometry2d.ts";
import { createPlayer, PLAYER, teleportPlayer, type PlayerState } from "../src/player/controller.ts";
import { ACTIONS, DEFAULT_BINDINGS, Input } from "../src/player/input.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import { solidPosts } from "../src/render/props/scene.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import type { WorldData } from "../src/world/types.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";

describe("sled spots on the real campus", () => {
  let world: WorldData;
  let collision: PropCollision<FootprintCollision>;
  beforeAll(async () => {
    world = await loadRealWorld();
    collision = new PropCollision(new FootprintCollision(world, buildLandmarks(world)));
    collision.setPosts(solidPosts(JSON.parse(readFileSync("public/data/props.json", "utf8")), collision));
  });

  it.each(SLED_SPOTS)("$id is a clear downhill run that ends by itself", (spot) => {
    const walker = createPlayer(collision, 0, 0, 0);
    expect(teleportPlayer(walker, spot.x, spot.z, collision, world.bounds)).not.toBe(walker);
    const sign = signPosition(spot);
    expect(collision.base.solidAt(sign.x, collision.terrainHeight(sign.x, sign.z) + 1, sign.z)).toBe(false);

    let sled = createSled(collision, spot.x, spot.z, spot.yaw);
    const top = sled.position.y;
    let steps = 0;
    let nearestRoad = Infinity;
    do {
      sled = stepSled(sled, { steer: 0, push: steps < 60, brake: false }, collision, world.bounds, FIXED_DT);
      expect(sled.bump, `step ${steps} at ${sled.position.x.toFixed(1)},${sled.position.z.toFixed(1)} after ${sled.distance.toFixed(0)} m`).toBeNull();
      if (steps % 15 === 0) {
        for (const way of world.ways) {
          if (way.kind !== "road") continue;
          const p = way.points;
          for (let i = 0; i + 3 < p.length; i += 2) {
            const near = closestOnSegment(sled.position.x, sled.position.z, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!);
            nearestRoad = Math.min(nearestRoad, Math.hypot(sled.position.x - near.x, sled.position.z - near.z));
          }
        }
      }
    } while (++steps < 60 / FIXED_DT && (steps < 60 || !sled.held));
    expect(sled.held).toBe(true);
    expect(sled.distance).toBeGreaterThan(40);
    expect(sled.topSpeed * 3.6).toBeGreaterThan(15);
    expect(top - sled.position.y).toBeGreaterThan(2);
    expect(nearestRoad).toBeGreaterThan(6);
    // Getting off at the bottom must not leave the walker stuck in something.
    expect(collision.sweepCapsule(sled.position, sled.position, PLAYER.radius, PLAYER.height)).toEqual([]);
  });
});

function key(target: EventTarget, type: "keydown" | "keyup", code: string): void {
  target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, key: code, repeat: false }));
}

describe("activities in the game", () => {
  const spot = SLED_SPOTS[0]!;
  /** A slope under the first spot, falling the way the run goes. */
  const slope = (x: number, z: number): number =>
    -((x - spot.x) * Math.sin(spot.yaw) - (z - spot.z) * Math.cos(spot.yaw)) * 0.12;

  function game(world = flatWorld([], slope)) {
    // The spot lies outside the little test world's bounds.
    world.bounds = { minX: -300, minZ: -300, maxX: 300, maxZ: 300 };
    const collision = new FootprintCollision(world);
    const keys = new EventTarget();
    const input = new Input(keys as unknown as Window);
    const flags = { winter: true, canAct: true, dashing: false };
    let player: PlayerState = createPlayer(collision, spot.x + 1, spot.z, 0);
    const activities = new Activities({
      input, collision, bounds: world.bounds, orbit: new OrbitCamera(),
      t: (message) => activityEnglish[message],
      player: () => player,
      setPlayer: (state) => { player = state; },
      canAct: () => flags.canAct,
      winter: () => flags.winter,
      reducedMotion: () => false,
      sledBlocked: () => flags.dashing,
    });
    const tick = (seconds: number): void => {
      for (let i = 0; i < seconds / FIXED_DT; i++) {
        player = activities.stepRide(player, FIXED_DT) ?? player;
        activities.stepSnow(player, FIXED_DT);
      }
    };
    const press = (code: string): void => { key(keys, "keydown", code); key(keys, "keyup", code); };
    return { activities, keys, input, flags, tick, press, player: () => player };
  }

  it("uses keys no other action has", () => {
    for (const action of ["sled", "snowball"] as const) {
      for (const code of DEFAULT_BINDINGS[action]) {
        // C is shared on purpose with Fun Mode's charge jump and ledge release (CONTEXT_SPLIT_OVERLAPS).
        const sharing = ACTIONS.filter((other) => DEFAULT_BINDINGS[other].includes(code) && !(code === "KeyC" && (other === "chargeJump" || other === "releaseLedge")));
        expect(sharing).toEqual([action]);
        // Taken by raw listeners: notes, tag, chat and menus.
        expect(["KeyN", "KeyT", "Slash", "Enter", "Escape"]).not.toContain(code);
      }
    }
  });

  it("does not take a key the player had already given to another action", () => {
    const saved = new Map([["mcgill.bindings.v1", JSON.stringify({ glider: ["KeyL"] })]]);
    const before = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: { getItem: (k: string) => saved.get(k) ?? null, setItem: () => {}, removeItem: () => {} },
    });
    try {
      const bindings = new Input(new EventTarget() as unknown as Window).getBindings();
      expect(bindings.glider).toEqual(["KeyL"]);
      expect(bindings.sled).toEqual([]);
      expect(bindings.snowball).toEqual(["KeyC", "KeyJ"]);
    } finally {
      Object.defineProperty(globalThis, "localStorage", { configurable: true, value: before });
    }
  });

  it("sits, slides on a held key, brakes to a stop and stands up", () => {
    const g = game();
    expect(g.activities.prompt()).toContain("L · sit on the sled");
    expect(g.activities.prompt()).toContain("not permission to sled here");
    g.press("KeyL");
    expect(g.activities.riding).toBe(true);
    expect(g.player().position.x).toBeCloseTo(spot.x);
    key(g.keys, "keydown", "KeyW");
    g.tick(3);
    key(g.keys, "keyup", "KeyW");
    expect(g.activities.sledState()!.speed).toBeGreaterThan(SLED.standSpeed);
    // Asked to get off at speed: it brakes first.
    g.press("KeyL");
    expect(g.activities.riding).toBe(true);
    expect(g.activities.prompt()).toBe("Stopping…");
    g.tick(4);
    expect(g.activities.riding).toBe(false);
    expect(g.player().anim).toBe("idle");
    expect(Math.hypot(g.player().position.x - spot.x, g.player().position.z - spot.z)).toBeGreaterThan(2);
  });

  it("offers nothing outside winter, and puts everything away when winter ends", () => {
    const g = game();
    g.press("KeyL");
    g.flags.winter = false;
    g.tick(0.1);
    expect(g.activities.riding).toBe(false);
    expect(g.activities.pins()).toEqual([]);
    expect(g.activities.prompt()).toBeNull();
    g.press("KeyL");
    g.press("KeyC");
    g.tick(1);
    expect(g.activities.riding).toBe(false);
    expect(g.activities.snowState().hand).toBe("empty");
  });

  it("ignores keys while a panel is open, and the sled during a dash", () => {
    const g = game();
    g.flags.canAct = false;
    g.press("KeyL");
    g.press("KeyC");
    expect(g.activities.riding).toBe(false);
    expect(g.activities.snowState().hand).toBe("empty");
    g.flags.canAct = true;
    g.flags.dashing = true;
    g.press("KeyL");
    expect(g.activities.riding).toBe(false);
  });

  it("packs on one press and throws on the next", () => {
    const g = game(flatWorld([box("far", 90, 90, 95, 95)], slope));
    g.press("KeyC");
    expect(g.activities.prompt()).toBe("Packing a snowball…");
    g.tick(1);
    expect(g.activities.prompt()).toContain("C · throw");
    g.press("KeyC");
    // The arm winds up first: the ball leaves the hand at the end of it, not at the key.
    expect(g.activities.snowState().balls).toHaveLength(0);
    g.tick(SNOWBALL.windupSeconds + 0.05);
    expect(g.activities.snowState().balls).toHaveLength(1);
  });

  it("has both languages with the same placeholders", () => {
    for (const name of Object.keys(activityEnglish) as (keyof typeof activityEnglish)[]) {
      const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();
      expect(placeholders(activityFrench[name]), name).toEqual(placeholders(activityEnglish[name]));
    }
  });
});
