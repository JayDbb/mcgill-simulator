/** FEAT-205.2: body, top, hair and clothing options on the one skinned avatar, and the look code that carries them. */
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { createBike } from "../src/player/bike.ts";
import { createPlayer, type PlayerState } from "../src/player/controller.ts";
import { mountBike } from "../src/player/ride.ts";
import { BIKE_SEAT, SLED_FIT } from "../src/render/character/bikeFit.ts";
import { createCharacter, type Character } from "../src/render/character/character.ts";
import { OUTFITS } from "../src/render/character/colorways.ts";
import { DEFAULT_LOOK, LOOK_CHOICES, LOOK_KEYS, readLook, type LookOptions } from "../src/render/character/look.ts";
import { characterGeometry } from "../src/render/character/model.ts";
import { JOINTS, type Joint } from "../src/render/character/pose.ts";
import {
  DEFAULT_CHARACTER,
  decodeLookCode,
  encodeLookCode,
  loadCharacterSettings,
  saveCharacterSettings,
} from "../src/ui/characterSettings.ts";
import { messages } from "../src/ui/locale.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const memory = new Map<string, string>();
function installStorage(): void {
  memory.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
      removeItem: (key: string) => { memory.delete(key); },
    },
  });
}
afterEach(() => memory.clear());

/** Every single-field change from the defaults. */
const VARIANTS: { key: keyof LookOptions; value: string; look: LookOptions }[] = LOOK_KEYS.flatMap((key) =>
  (LOOK_CHOICES[key] as readonly string[]).filter((value) => value !== DEFAULT_LOOK[key]).map((value) => ({
    key, value, look: { ...DEFAULT_LOOK, [key]: value } as LookOptions,
  })),
);

describe("the look options", () => {
  it("has the choices the Character tab lists", () => {
    expect(LOOK_CHOICES.body.length).toBeGreaterThanOrEqual(3);
    expect(LOOK_CHOICES.top.length).toBeGreaterThanOrEqual(3);
    expect(LOOK_CHOICES.hair.length).toBeGreaterThanOrEqual(4);
    expect(LOOK_CHOICES.hairColor.length).toBeGreaterThanOrEqual(5);
    expect(Object.keys(OUTFITS).length).toBeGreaterThanOrEqual(6);
  });

  it("reads a partial or damaged save back onto the defaults", () => {
    expect(readLook(undefined)).toEqual(DEFAULT_LOOK);
    expect(readLook({ hair: "long", top: "nonsense", body: 4 })).toEqual({ ...DEFAULT_LOOK, hair: "long" });
  });

  it("draws the default look exactly as before the options existed", () => {
    expect(characterGeometry(OUTFITS.red).getAttribute("position").count).toBe(6432);
    expect(characterGeometry(OUTFITS.red, DEFAULT_LOOK).getAttribute("position").count).toBe(6432);
  });

  it.each(VARIANTS)("changes the drawn figure for $key $value", ({ look }) => {
    const base = characterGeometry(OUTFITS.red).getAttribute("position");
    const shown = characterGeometry(OUTFITS.red, look);
    const a = shown.getAttribute("position");
    const colours = shown.getAttribute("color");
    const baseColours = characterGeometry(OUTFITS.red).getAttribute("color");
    let different = a.count !== base.count;
    for (let i = 0; !different && i < a.count; i++) {
      different = a.getX(i) !== base.getX(i) || a.getY(i) !== base.getY(i) || colours.getX(i) !== baseColours.getX(i);
    }
    expect(different).toBe(true);
  });

  it.each(VARIANTS)("is still one skinned mesh and one draw call for $key $value", ({ look }) => {
    const character = createCharacter(new FootprintCollision(flatWorld()), "red", look);
    const meshes = character.snapshot().meshes;
    expect(meshes).toEqual(["winter-student", "contact-shadow"].slice(0, meshes.length));
    expect(meshes.length).toBe(createCharacter(new FootprintCollision(flatWorld()), "red").snapshot().meshes.length);
    expect(character.snapshot().look).toEqual(look);
  });
});

/** The solid vertices as posed, in world space, with the joint each follows. */
function skinned(character: Character): { joint: Joint; at: THREE.Vector3 }[] {
  const mesh = character.object.children[0] as THREE.SkinnedMesh;
  character.object.updateMatrixWorld(true);
  mesh.skeleton.update();
  const position = mesh.geometry.getAttribute("position");
  const ink = mesh.geometry.getAttribute("ink");
  const bone = mesh.geometry.getAttribute("skinIndex");
  const out: { joint: Joint; at: THREE.Vector3 }[] = [];
  for (let i = 0; i < position.count; i++) {
    if (ink.getX(i) > 0.5) continue;
    const at = new THREE.Vector3().fromBufferAttribute(position, i);
    mesh.applyBoneTransform(i, at);
    out.push({ joint: JOINTS[bone.getX(i)]!, at: mesh.localToWorld(at) });
  }
  return out;
}

/** Where the body that sits (hips, thighs, torso) reaches, in the figure's frame facing -z. */
function seatExtent(character: Character): { low: number; side: number; front: number; back: number } {
  const seated = skinned(character).filter(({ joint }) => ["spine", "legL", "legR", "kneeL", "kneeR"].includes(joint));
  const [first] = seated;
  const out = { low: first!.at.y, side: 0, front: Infinity, back: -Infinity };
  for (const { at } of seated) {
    out.low = Math.min(out.low, at.y);
    out.side = Math.max(out.side, Math.abs(at.x));
    out.front = Math.min(out.front, at.z);
    out.back = Math.max(out.back, at.z);
  }
  return out;
}

describe("the options on the bike and the sled", () => {
  const collision = new FootprintCollision(flatWorld());
  const ridden = (look: LookOptions, how: "bike" | "sled"): Character => {
    const parked = createBike(collision, 0, -1, 0);
    const mounted = mountBike(createPlayer(collision, 0, 0), parked)!.player;
    const state: PlayerState = mounted;
    const character = createCharacter(collision, "red", look);
    character.reset(state, { speed: 0, drive: 0, ...(how === "sled" ? { sled: true } : {}) });
    const seat = how === "bike" ? BIKE_SEAT : { seat: SLED_FIT.deck, back: SLED_FIT.back, pitch: 0, roll: 0 };
    character.update(state.position, 0, 1, { pitch: 0, roll: 0, ...seat });
    return character;
  };

  it.each(["bike", "sled"] as const)("sits no lower or wider on the %s than the default look, beyond a hand's breadth", (how) => {
    const base = seatExtent(ridden(DEFAULT_LOOK, how));
    for (const { key, value, look } of VARIANTS) {
      const got = seatExtent(ridden(look, how));
      const where = `${key} ${value} on the ${how}`;
      expect(got.low, `${where}: sinks into the seat`).toBeGreaterThan(base.low - 0.01);
      expect(got.side, `${where}: spreads past the seat`).toBeLessThan(base.side + 0.05);
      expect(got.front, `${where}: into the handlebars`).toBeGreaterThan(base.front - 0.04);
      expect(got.back, `${where}: behind the seat`).toBeLessThan(base.back + 0.05);
    }
  });
});

describe("the look code", () => {
  it("still reads codes made before the options existed", () => {
    expect(decodeLookCode("c.teal.Jay")).toEqual({ name: "Jay", outfit: "teal", ...DEFAULT_LOOK });
    expect(decodeLookCode("c.red.")).toEqual({ name: "", outfit: "red", ...DEFAULT_LOOK });
  });

  it("writes the short old form while every option is a default, so old clients read it", () => {
    expect(encodeLookCode({ ...DEFAULT_CHARACTER, name: "Jay", outfit: "teal" })).toBe("c.teal.Jay");
  });

  it("round-trips every option and a 24-character name", () => {
    const name = "Ada, the 24-char student";
    expect(name.length).toBe(24);
    const settings = {
      name, outfit: "slate" as const, body: "broad" as const, top: "vest" as const, hair: "ponytail" as const,
      hairColor: "auburn" as const, pants: "brown" as const, hat: "bare" as const, skin: "medium" as const,
    };
    const code = encodeLookCode(settings);
    expect(code.startsWith("c2.")).toBe(true);
    expect(decodeLookCode(code)).toEqual(settings);
    expect(code.length).toBeLessThan(120);
  });

  it.each(VARIANTS)("round-trips $key $value", ({ look }) => {
    const settings = { ...DEFAULT_CHARACTER, name: "x", ...look };
    expect(decodeLookCode(encodeLookCode(settings))).toEqual(settings);
  });

  it("rejects damaged new-form codes", () => {
    expect(decodeLookCode("c2.red.broad.parka")).toBeNull();
    expect(decodeLookCode("c2.nope.regular.parka.cropped.brown.navy.toque.x")).toBeNull();
    expect(decodeLookCode("c2.red.huge.parka.cropped.brown.navy.toque.x")).toBeNull();
  });
});

describe("saving the look", () => {
  it("migrates an old saved character and an old coat-only save", () => {
    installStorage();
    localStorage.setItem("mcgill.character.v1", JSON.stringify({ name: "Old", outfit: "mustard" }));
    expect(loadCharacterSettings()).toEqual({ name: "Old", outfit: "mustard", ...DEFAULT_LOOK });
    memory.clear();
    localStorage.setItem("mcgill.outfit.v1", "violet");
    expect(loadCharacterSettings()).toEqual({ ...DEFAULT_CHARACTER, outfit: "violet" });
  });

  it("persists the options and survives a damaged field", () => {
    installStorage();
    const saved = saveCharacterSettings({ ...DEFAULT_CHARACTER, name: "Jay", hair: "curly", top: "jacket", hat: "bare" });
    expect(loadCharacterSettings()).toEqual(saved);
    localStorage.setItem("mcgill.character.v1", JSON.stringify({ ...saved, hair: "bogus" }));
    expect(loadCharacterSettings().hair).toBe(DEFAULT_LOOK.hair);
    expect(loadCharacterSettings().top).toBe("jacket");
  });
});

describe("the Character tab text", () => {
  it("names every option in English and French and no longer waits on a render hook", () => {
    for (const language of ["en", "fr"] as const) {
      const table = messages[language] as Record<string, string>;
      for (const key of LOOK_KEYS) {
        expect(table[`look_${key}`], `${language} label ${key}`).toBeTruthy();
        for (const value of LOOK_CHOICES[key]) expect(table[`look_${key}_${value}`], `${language} ${key} ${value}`).toBeTruthy();
      }
      for (const outfit of Object.keys(OUTFITS)) {
        expect(table[`outfit${outfit[0]!.toUpperCase()}${outfit.slice(1)}`], `${language} outfit ${outfit}`).toBeTruthy();
      }
      expect(table.characterNote).not.toMatch(/render hook|crochet/i);
    }
  });
});
