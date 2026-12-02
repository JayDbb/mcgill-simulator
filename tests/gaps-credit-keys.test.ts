/** Gaps found after the winter, photo and share features landed: credit line, key rows, key table. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { activityEnglish, activityFrench } from "../src/activities/strings.ts";
import { creditLine } from "../src/photo/capture.ts";
import { photoEnglish, photoFrench } from "../src/photo/strings.ts";
import { ACTIONS, ALLOWED_OVERLAPS, DEFAULT_BINDINGS, type Action } from "../src/player/input.ts";

describe("photo credit line", () => {
  it("credits OpenStreetMap and the NRCan HRDEM elevation data under the OGL, in both languages", () => {
    for (const table of [photoEnglish, photoFrench]) {
      const line = creditLine({
        product: "McGill Simulator",
        unofficial: table.photoUnofficial,
        mapData: table.photoCredit,
        contributors: "OpenStreetMap",
        elevation: table.photoElevation,
      });
      expect(line).toContain("OpenStreetMap");
      expect(line).toContain("HRDEM");
      expect(line).toContain("2.0");
    }
  });
});

describe("remappable key rows", () => {
  it("bell, sled and snowball have a settings row with EN and FR labels", () => {
    const main = readFileSync("src/ui/bindingRows.ts", "utf8");
    for (const [action, label] of [["bell", "bindBell"], ["sled", "bindSled"], ["snowball", "bindSnowball"]] as const) {
      expect(main).toContain(`{ action: "${action}", label: "${label}" }`);
      expect(activityEnglish[label]).toBeTruthy();
      expect(activityFrench[label]).toBeTruthy();
    }
  });
});

describe("default bindings", () => {
  // ALLOWED_OVERLAPS holds the charge-jump/ledge-release pair and the context-split pairs (fly+glider on X, snowball+chargeJump/releaseLedge on C).
  it("never share a key between two actions, except the declared overlaps", () => {
    const owner = new Map<string, Action>();
    for (const action of ACTIONS) {
      for (const code of DEFAULT_BINDINGS[action]) {
        const other = owner.get(code);
        if (other && other !== action) {
          const allowed = ALLOWED_OVERLAPS.some(([a, b]) => (a === action && b === other) || (a === other && b === action));
          expect(allowed, `${action} and ${other} both default to ${code}`).toBe(true);
        }
        owner.set(code, action);
      }
    }
  });

  it("keeps the keys I K U Y P O 1-4 each on exactly one action", () => {
    for (const code of ["KeyI", "KeyK", "KeyU", "KeyY", "KeyP", "KeyO", "Digit1", "Digit2", "Digit3", "Digit4"]) {
      expect(ACTIONS.filter((a) => DEFAULT_BINDINGS[a].includes(code)), code).toHaveLength(1);
    }
  });
});
