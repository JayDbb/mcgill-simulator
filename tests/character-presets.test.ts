/** FEAT-224: presets, the seeded randomiser, skin tones, the look code with and without a tone, and undo. */
import { afterEach, describe, expect, it } from "vitest";
import { OUTFITS, type OutfitName } from "../src/render/character/colorways.ts";
import { DEFAULT_LOOK, SKINS, SKIN_HEX, readLook } from "../src/render/character/look.ts";
import {
  MIN_CONTRAST, PRESETS, contrast, contrastReport, isGoodContrast, matchingPreset, randomLook, seededRandom,
} from "../src/render/character/presets.ts";
import { DEFAULT_CHARACTER, decodeLookCode, encodeLookCode, loadCharacterSettings, saveCharacterSettings } from "../src/ui/characterSettings.ts";
import { createUndo } from "../src/ui/characterUndo.ts";
import { messages } from "../src/ui/locale.ts";

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); },
  },
});
afterEach(() => memory.clear());

describe("presets", () => {
  it("are five, valid, distinct and named in both languages", () => {
    expect(PRESETS).toHaveLength(5);
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(5);
    for (const p of PRESETS) {
      expect(Object.hasOwn(OUTFITS, p.outfit)).toBe(true);
      expect(readLook(p.look)).toEqual(p.look);
      const key = `preset_${p.id}` as keyof typeof messages.en;
      expect(messages.en[key]).toBeTruthy();
      expect(messages.fr[key]).toBeTruthy();
    }
    expect(new Set(PRESETS.map((p) => JSON.stringify(p))).size).toBe(5);
  });

  it("all pass the contrast rules", () => {
    for (const p of PRESETS) expect(isGoodContrast(p.outfit, p.look), `${p.id} ${JSON.stringify(contrastReport(p.outfit, p.look))}`).toBe(true);
  });

  it("finds the preset a look equals", () => {
    for (const p of PRESETS) expect(matchingPreset(p.outfit, p.look)?.id).toBe(p.id);
    expect(matchingPreset("red", { ...DEFAULT_LOOK, hat: "bare" })).toBeNull();
  });
});

describe("skin tones", () => {
  it("are distinct colours and the default is the old one", () => {
    expect(SKINS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(Object.values(SKIN_HEX)).size).toBe(SKINS.length);
    expect(SKIN_HEX[DEFAULT_LOOK.skin]).toBe("#c98e6b");
  });

  it("round-trip through the look code", () => {
    for (const skin of SKINS) {
      const settings = { ...DEFAULT_CHARACTER, name: "Ana", hair: "long" as const, skin };
      expect(decodeLookCode(encodeLookCode(settings))).toEqual(settings);
    }
  });

  it("keep codes without a tone byte for byte, and read old codes with the default tone", () => {
    expect(encodeLookCode({ ...DEFAULT_CHARACTER, name: "Ana" })).toBe("c.red.Ana");
    const plain = { ...DEFAULT_CHARACTER, name: "Ana", body: "slim" as const };
    expect(encodeLookCode(plain)).toBe("c2.red.slim.parka.cropped.brown.navy.toque.Ana");
    expect(encodeLookCode({ ...plain, skin: "deep" })).toBe("c3.red.slim.parka.cropped.brown.navy.toque.deep.Ana");
    expect(decodeLookCode("c.teal.Bo")).toEqual({ ...DEFAULT_CHARACTER, outfit: "teal", name: "Bo" });
    expect(decodeLookCode("c2.red.slim.parka.cropped.brown.navy.toque.Ana")).toEqual(plain);
  });

  it("reject malformed codes", () => {
    expect(decodeLookCode("c2.red.slim.parka.cropped.brown.navy.toque.deep.Ana")).toBeNull();
    expect(decodeLookCode("c3.red.slim.parka.cropped.brown.navy.toque.Ana")).toBeNull();
    expect(decodeLookCode("c3.red.slim.parka.cropped.brown.navy.toque.purple.Ana")).toBeNull();
  });

  it("migrate a save made before they existed", () => {
    memory.set("mcgill.character.v1", JSON.stringify({ name: "Old", outfit: "teal", body: "broad", top: "vest", hair: "curly", hairColor: "grey", pants: "brown", hat: "bare" }));
    const loaded = loadCharacterSettings();
    expect(loaded).toMatchObject({ name: "Old", outfit: "teal", body: "broad", skin: DEFAULT_LOOK.skin });
    expect(saveCharacterSettings({ ...loaded, skin: "tan" }).skin).toBe("tan");
    expect(loadCharacterSettings().skin).toBe("tan");
    memory.set("mcgill.character.v1", JSON.stringify({ skin: "green" }));
    expect(loadCharacterSettings().skin).toBe(DEFAULT_LOOK.skin);
  });
});

describe("randomise", () => {
  it("is deterministic per seed and varies across seeds", () => {
    expect(randomLook(7)).toEqual(randomLook(7));
    expect(new Set(Array.from({ length: 50 }, (_, i) => JSON.stringify(randomLook(i)))).size).toBeGreaterThan(40);
    const a = seededRandom(1);
    expect(a()).not.toBe(a());
  });

  it("never gives a low-contrast combination, over many seeds", () => {
    const skins = new Set<string>();
    const outfits = new Set<OutfitName>();
    const keys = Object.keys(MIN_CONTRAST) as (keyof typeof MIN_CONTRAST)[];
    for (let seed = 0; seed < 5000; seed++) {
      const { outfit, look } = randomLook(seed * 2654435761 + 12345);
      expect(readLook(look)).toEqual(look);
      const r = contrastReport(outfit, look);
      for (const key of keys) expect(r[key]).toBeGreaterThanOrEqual(MIN_CONTRAST[key]);
      skins.add(look.skin);
      outfits.add(outfit);
    }
    expect(skins.size).toBe(SKINS.length);
    expect(outfits.size).toBe(Object.keys(OUTFITS).length);
  });

  it("measures contrast sensibly", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrast("#c98e6b", "#c98e6b")).toBe(1);
  });
});

describe("undo", () => {
  it("steps back through changes, bounded", () => {
    const undo = createUndo<number>(3);
    expect(undo.pop()).toBeUndefined();
    undo.push(1); undo.push(2); undo.push(3); undo.push(4);
    expect(undo.size()).toBe(3);
    expect([undo.pop(), undo.pop(), undo.pop(), undo.pop()]).toEqual([4, 3, 2, undefined]);
  });
});
