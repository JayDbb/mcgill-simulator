import { describe, expect, it } from "vitest";
import { ACTIONS, DEFAULT_BINDINGS } from "../src/player/input.ts";
import { FUN_BINDING_ROWS, KEY_BINDING_ROWS } from "../src/ui/bindingRows.ts";
import { messages } from "../src/ui/locale.ts";

describe("settings key rows", () => {
  const rows = [...KEY_BINDING_ROWS, ...FUN_BINDING_ROWS];

  it("has a row for every action in DEFAULT_BINDINGS, exactly once", () => {
    const rowed: string[] = rows.map((r) => r.action);
    expect(Object.keys(DEFAULT_BINDINGS).filter((a) => !rowed.includes(a))).toEqual([]);
    expect(ACTIONS.filter((a) => !rowed.includes(a))).toEqual([]);
    expect(new Set(rowed).size).toBe(rowed.length);
  });

  it("labels every row in English and French, and the French differs for words that are not shared", () => {
    for (const language of ["en", "fr"] as const) {
      for (const row of rows) expect(messages[language][row.label], `${language} ${row.action}`).toBeTruthy();
    }
    for (const key of ["bindPhoto", "bindEmoteWave", "bindFindPlace", "bindShareHere", "bindWhereIs"] as const) {
      expect(messages.fr[key]).not.toBe(messages.en[key]);
    }
  });

  it("has refusal messages in both languages", () => {
    for (const language of ["en", "fr"] as const) {
      for (const key of ["bindRefusedEmpty", "bindRefusedSlot", "bindRefusedOther"] as const) {
        expect(messages[language][key].length).toBeGreaterThan(5);
      }
    }
  });
});
