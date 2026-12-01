/** Emotes and the snow angel: keys, the state machine, the poses and the imprint left in the snow. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { angelRoom, EMOTE, Emotes, endEmote, NO_EMOTE, startEmote, stepEmote, type EmoteState } from "../src/emotes/emotes.ts";
import { angelTexels, IMPRINTS, ImprintStore, insideAngel } from "../src/emotes/imprints.ts";
import { emoteEnglish, emoteFrench } from "../src/emotes/strings.ts";
import { createPlayer, type PlayerState } from "../src/player/controller.ts";
import { ACTIONS, DEFAULT_BINDINGS, Input, type Action, type BindingMap } from "../src/player/input.ts";
import { ANGEL_STILL_SPREAD, emoteSeat, withEmote, type EmoteKind } from "../src/render/character/emotePose.ts";
import { clipPose, mixPose, soleHeight } from "../src/render/character/pose.ts";
import { photoEnglish, photoFrench } from "../src/photo/strings.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { box, flatWorld } from "./helpers.ts";

const NEW: Action[] = ["photo", "emoteWave", "emoteCheer", "emoteSit", "snowAngel"];

function key(target: EventTarget, type: "keydown" | "keyup", code: string): void {
  target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, key: code, repeat: false }));
}

describe("keys", () => {
  it("do not clash with any other binding, or with the keys main.ts and the dialogs listen for", () => {
    const reserved = new Set(["Escape", "Tab", "Enter", "KeyN", "KeyT", "Backquote"]);
    for (const action of NEW) {
      for (const code of DEFAULT_BINDINGS[action]) {
        expect(reserved.has(code), `${action} ${code}`).toBe(false);
        for (const other of ACTIONS) {
          if (other !== action) expect(DEFAULT_BINDINGS[other].includes(code), `${action} vs ${other} on ${code}`).toBe(false);
        }
      }
    }
  });

  it("do not take a key a player already gave to another action", () => {
    const memory = new Map<string, string>();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => memory.get(k) ?? null,
        setItem: (k: string, v: string) => memory.set(k, v),
        removeItem: (k: string) => memory.delete(k),
      },
    });
    memory.set("mcgill.bindings.v1", JSON.stringify({ sprint: ["KeyP"], jump: ["Digit1"] }));
    const input = new Input(new EventTarget() as unknown as Window);
    expect(input.getBindings().sprint).toEqual(["KeyP"]);
    expect(input.getBindings().photo).toEqual([]);
    expect(input.getBindings().emoteWave).toEqual([]);
    expect(input.getBindings().emoteCheer).toEqual([...DEFAULT_BINDINGS.emoteCheer]);
  });

  it("have English and French text, and the same placeholders in both", () => {
    const pairs: [Record<string, string>, Record<string, string>][] = [[emoteEnglish, emoteFrench], [photoEnglish, photoFrench]];
    for (const [en, fr] of pairs) {
      expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
      for (const name of Object.keys(en)) {
        expect(fr[name]!.length).toBeGreaterThan(0);
        expect(fr[name]!.match(/\{\w+\}/g) ?? []).toEqual(en[name]!.match(/\{\w+\}/g) ?? []);
      }
    }
  });
});

const run = (state: EmoteState, seconds: number, cancel = false, still = false): { state: EmoteState; stamps: number } => {
  let stamps = 0;
  for (let t = 0; t < seconds; t += FIXED_DT) {
    const step = stepEmote(state, FIXED_DT, cancel, still);
    state = step.state;
    stamps += Number(step.stamped);
  }
  return { state, stamps };
};

describe("the emote state machine", () => {
  it("settles into a pose over its own time, and a wave then ends by itself", () => {
    let { state } = run(startEmote(NO_EMOTE, "wave").state, EMOTE.enter.wave + 0.05);
    expect(state.weight).toBe(1);
    expect(state.kind).toBe("wave");
    ({ state } = run(state, EMOTE.last.wave! + EMOTE.exit.wave + 0.2));
    expect(state).toEqual(NO_EMOTE);
  });

  it("holds a sit until the player does something else, then gets up in a moment", () => {
    let { state } = run(startEmote(NO_EMOTE, "sit").state, 30);
    expect(state.kind).toBe("sit");
    expect(state.weight).toBe(1);
    ({ state } = run(state, EMOTE.exit.sit + 0.1, true));
    expect(state).toEqual(NO_EMOTE);
  });

  it("starting the same held pose again gets up; a different pose takes over", () => {
    const sitting = run(startEmote(NO_EMOTE, "sit").state, 1).state;
    expect(startEmote(sitting, "sit").state.leaving).toBe(true);
    expect(startEmote(sitting, "wave").state).toMatchObject({ kind: "wave", leaving: false, time: 0 });
    expect(endEmote(NO_EMOTE).state).toEqual(NO_EMOTE);
  });

  it("leaves an imprint only for a snow angel that lay long enough", () => {
    const quick = run(startEmote(NO_EMOTE, "angel").state, EMOTE.lie - 0.3);
    expect(run(quick.state, 1, true).stamps).toBe(0);
    const long = run(startEmote(NO_EMOTE, "angel").state, EMOTE.lie + 0.3);
    const up = run(long.state, 1, true);
    expect(up.stamps).toBe(1);
    expect(up.state).toEqual(NO_EMOTE);
  });

  it("with reduced motion, goes straight to the pose and back", () => {
    const { state } = run(startEmote(NO_EMOTE, "angel").state, EMOTE.still + 0.05, false, true);
    expect(state.weight).toBe(1);
    expect(run(state, EMOTE.still + 0.05, true, true).state).toEqual(NO_EMOTE);
  });
});

describe("the emote poses", () => {
  const idle = clipPose("idle", 0, 0);
  const at = (kind: EmoteKind, time = 0.5, still = false) => withEmote(idle, { kind, time, weight: 1, still });

  it("leave the base pose alone at zero weight", () => {
    for (const kind of ["wave", "cheer", "sit", "angel"] as const) {
      expect(withEmote(idle, { kind, time: 1, weight: 0 })).toBe(idle);
    }
    expect(withEmote(idle, undefined)).toBe(idle);
  });

  it("raise the arms for a wave and a cheer", () => {
    expect(at("wave").joints.armR[2]).toBeGreaterThan(1.8);
    expect(Math.abs(at("cheer").joints.armL[2])).toBeGreaterThan(2.4);
    expect(at("cheer").joints.armR[2]).toBeGreaterThan(2.4);
  });

  it("sit with the boots on the snow", () => {
    const pose = at("sit");
    for (const side of ["L", "R"] as const) {
      expect(soleHeight(pose, side)).toBeGreaterThan(-0.05);
      expect(soleHeight(pose, side)).toBeLessThan(0.1);
    }
    expect(pose.lift).toBeLessThan(-0.5);
    expect(emoteSeat({ kind: "sit", time: 1, weight: 1 })).toBeUndefined();
  });

  it("lie the angel on its back, centred where the walker stood and resting on the snow", () => {
    const seat = emoteSeat({ kind: "angel", time: 1, weight: 1 })!;
    expect(seat.pitch).toBeCloseTo(Math.PI / 2);
    expect(seat.seat).toBeLessThan(-0.8);
    expect(seat.seat).toBeGreaterThan(-0.95);
    expect(seat.back).toBeLessThan(0);
    expect(emoteSeat({ kind: "angel", time: 1, weight: 0 })).toBeUndefined();
    const half = emoteSeat({ kind: "angel", time: 1, weight: 0.5 })!;
    expect(half.pitch).toBeGreaterThan(0);
    expect(half.pitch).toBeLessThan(seat.pitch);
  });

  it("sweep the angel's limbs through the whole span, or hold still with reduced motion", () => {
    const spread = (time: number) => at("angel", time).joints.armR[2];
    expect(spread(0)).toBeLessThan(0.3);
    expect(spread(1.2)).toBeGreaterThan(2.6);
    expect(at("angel", 0.3, true).joints).toEqual(at("angel", 1.7, true).joints);
    expect(at("wave", 0.1, true).joints).toEqual(at("wave", 0.7, true).joints);
    expect(at("cheer", 0.1, true).joints).toEqual(at("cheer", 0.7, true).joints);
    expect(at("wave", 0.1).joints).not.toEqual(at("wave", 0.3).joints);
  });

  it("blend smoothly from the base pose", () => {
    const half = withEmote(idle, { kind: "cheer", time: 0, weight: 0.5 });
    const full = at("cheer", 0);
    expect(half.joints.armR[2]).toBeGreaterThan(idle.joints.armR[2]);
    expect(half.joints.armR[2]).toBeLessThan(full.joints.armR[2]);
    expect(mixPose(idle, idle, 0).joints.armR).toEqual(idle.joints.armR);
  });
});

describe("the snow angel imprint", () => {
  it("has a head, a body, two wings and a skirt, mirrored left to right", () => {
    expect(insideAngel(0, -0.7)).toBe(true);
    expect(insideAngel(0, -0.2)).toBe(true);
    expect(insideAngel(0.7, -0.6)).toBe(true);
    expect(insideAngel(0, 0.7)).toBe(true);
    expect(insideAngel(0.9, 0.9)).toBe(false);
    expect(insideAngel(0, -1)).toBe(false);
    for (const [u, v] of [[0.3, -0.5], [0.5, 0.4], [0.7, -0.8], [0.1, 0.8]] as const) {
      expect(insideAngel(u, v)).toBe(insideAngel(-u, v));
    }
    expect(ANGEL_STILL_SPREAD).toBeGreaterThan(0.5);
  });

  it("fills a good part of its texture, with a darker rim", () => {
    const texels = angelTexels();
    expect(texels.length).toBe(IMPRINTS.texels ** 2 * 4);
    let filled = 0;
    let rim = 0;
    for (let i = 3; i < texels.length; i += 4) {
      if (texels[i]) filled++;
      if (texels[i]! > 200) rim++;
    }
    expect(filled).toBeGreaterThan(IMPRINTS.texels ** 2 * 0.15);
    expect(rim).toBeGreaterThan(20);
  });

  it("keeps a few, merges close ones, fades with time and clears when the snow goes", () => {
    const store = new ImprintStore();
    store.add(0, 0, 0);
    store.add(0.5, 0, 1);
    expect(store.items).toHaveLength(1);
    for (let i = 0; i < IMPRINTS.max + 5; i++) store.add(i * 5, 0, 0);
    expect(store.items).toHaveLength(IMPRINTS.max);
    store.step(IMPRINTS.life + 1, true);
    expect(store.items).toHaveLength(0);
    store.add(1, 1, 0);
    store.step(1, false);
    expect(store.items).toHaveLength(0);
  });
});

describe("emotes in the game", () => {
  function game(options: { winter?: boolean; buildings?: ReturnType<typeof box>[]; slope?: number } = {}) {
    const slope = options.slope ?? 0;
    const world = flatWorld(options.buildings ?? [], (x) => x * slope);
    const collision = new FootprintCollision(world);
    const keys = new EventTarget();
    const bindings = Object.fromEntries(ACTIONS.map((a) => [a, [...DEFAULT_BINDINGS[a]]])) as BindingMap;
    const input = new Input(keys as unknown as Window, bindings);
    const flags = { winter: options.winter ?? true, canAct: true, busy: false, still: false };
    let player: PlayerState = createPlayer(collision, 0, 0, 0);
    const imprints = new ImprintStore();
    const emotes = new Emotes({
      input, collision, bounds: world.bounds, imprints,
      t: (message) => emoteEnglish[message],
      player: () => player,
      canAct: () => flags.canAct,
      winter: () => flags.winter,
      reducedMotion: () => flags.still,
      busy: () => flags.busy,
    });
    const step = (seconds: number): void => {
      for (let t = 0; t < seconds; t += FIXED_DT) emotes.step(player, FIXED_DT);
    };
    return { emotes, keys, flags, imprints, step, input, collision, setPlayer: (next: PlayerState) => { player = next; } };
  }

  it("sits on a key and gets up on a movement key, never holding the player", () => {
    const g = game();
    key(g.keys, "keydown", "Digit3");
    key(g.keys, "keyup", "Digit3");
    g.step(1);
    expect(g.emotes.kind()).toBe("sit");
    expect(g.emotes.action()).toMatchObject({ kind: "sit", weight: 1 });
    expect(g.emotes.prompt()).toBe("Move to get up");
    key(g.keys, "keydown", "KeyW");
    g.step(0.5);
    expect(g.emotes.kind()).toBeNull();
    expect(g.emotes.action()).toBeUndefined();
  });

  it("tells the player how to get up only from a pose that holds", () => {
    const g = game();
    g.emotes.press("wave");
    g.step(0.5);
    expect(g.emotes.prompt()).toBeNull();
    g.emotes.press("sit");
    g.step(0.5);
    expect(g.emotes.prompt()).toBe("Move to get up");
  });

  it("ends when the walker leaves the ground, is pushed, or something else takes the hands", () => {
    for (const end of ["air", "pushed", "busy", "mounted"] as const) {
      const g = game();
      g.emotes.press("sit");
      g.step(0.6);
      const base = createPlayer(g.collision, 0, 0, 0);
      if (end === "air") g.setPlayer({ ...base, mode: "air" });
      if (end === "pushed") g.setPlayer({ ...base, position: { ...base.position, x: 1 } });
      if (end === "busy") g.flags.busy = true;
      if (end === "mounted") g.setPlayer({ ...base, mounted: true });
      g.step(1);
      expect(g.emotes.kind(), end).toBeNull();
    }
  });

  it("does nothing while a panel is open or something else is busy", () => {
    const g = game();
    g.flags.canAct = false;
    g.emotes.press("wave");
    expect(g.emotes.active).toBe(false);
    g.flags.canAct = true;
    g.flags.busy = true;
    g.emotes.press("wave");
    expect(g.emotes.active).toBe(false);
  });

  it("lies down in winter, leaves an imprint where it lay, and stands up on the first step", () => {
    const g = game();
    g.emotes.press("angel");
    g.step(EMOTE.lie + 1);
    expect(g.emotes.kind()).toBe("angel");
    expect(g.imprints.items).toHaveLength(0);
    key(g.keys, "keydown", "KeyA");
    g.step(1);
    expect(g.imprints.items).toHaveLength(1);
    expect(g.imprints.items[0]).toMatchObject({ x: 0, z: 0 });
    expect(g.emotes.kind()).toBeNull();
  });

  it("explains why there is no snow angel out of winter, on a slope, or among walls", () => {
    const summer = game({ winter: false });
    summer.emotes.press("angel");
    expect(summer.emotes.active).toBe(false);
    expect(summer.emotes.prompt()).toBe(emoteEnglish.emoteNeedSnow);
    const steep = game({ slope: 0.5 });
    steep.emotes.press("angel");
    expect(steep.emotes.active).toBe(false);
    expect(steep.emotes.prompt()).toBe(emoteEnglish.emoteNoRoom);
    steep.step(EMOTE.notice + 0.1);
    expect(steep.emotes.prompt()).toBeNull();
    const walled = game({ buildings: [box("wall", 0.6, -5, 3, 5)] });
    walled.emotes.press("angel");
    expect(walled.emotes.active).toBe(false);
    summer.emotes.press("cheer");
    expect(summer.emotes.kind()).toBe("cheer");
  });

  it("checks the room for a snow angel all round the walker", () => {
    const world = flatWorld([box("wall", 0.6, -5, 3, 5)]);
    const collision = new FootprintCollision(world);
    expect(angelRoom({ x: 0, y: 0, z: 0 }, 0, collision)).toBe("blocked");
    expect(angelRoom({ x: -20, y: 0, z: 0 }, 0, collision)).toBe("ok");
  });

  it("is dropped by a reset, as after a teleport", () => {
    const g = game();
    g.emotes.press("sit");
    g.emotes.reset();
    expect(g.emotes.kind()).toBeNull();
  });
});
