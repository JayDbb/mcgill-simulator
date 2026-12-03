/** No keyboard hints on a touch screen: prompts lose their key names and keep what the key was for. */
import { afterEach, describe, expect, it } from "vitest";
import { resolveKeys } from "../src/ui/keyLabel.ts";
import { hintKey, KEY_MARK, setTouchUi, tidyHint, touchProse } from "../src/ui/touchHints.ts";

afterEach(() => setTouchUi(null));
const m = KEY_MARK;

describe("tidyHint", () => {
  it("leaves a text without a mark, and every desktop prompt, exactly as it was", () => {
    expect(tidyHint("E · sit on the sled")).toBe("E · sit on the sled");
    setTouchUi(false);
    expect(hintKey("E")).toBe("E");
  });

  it("keeps the action of a prompt that has one key", () => {
    expect(tidyHint(`${m} Ride`)).toBe("Ride");
    expect(tidyHint(`${m} · sit on the sled`)).toBe("Sit on the sled");
    expect(tidyHint(`${m} · throw the snowball (aim with the camera)`)).toBe("Throw the snowball (aim with the camera)");
  });

  it("drops the parts of a control list that only describe keys", () => {
    expect(tidyHint(`${m} · play tennis on this court · ${m}: menu for practice`)).toBe("Play tennis on this court");
    expect(tidyHint(`${m} push off · ${m} ${m} steer · ${m} brake · ${m} stand up`)).toBe("");
    expect(tidyHint(`Hold ${m} to abandon`)).toBe("");
  });
});

describe("on a touch screen", () => {
  it("shows no key in a short prompt and keeps a keyboard controls list", () => {
    setTouchUi(true);
    expect(hintKey("E")).toBe(KEY_MARK);
    expect(resolveKeys("{k:bike} Ride")).toBe("Ride");
    expect(resolveKeys("{k:bike} Take a bike", "en")).toBe("Take a bike");
    const list = "Desktop keys: {k:forward}{k:left}{k:back}{k:right} move, {k:jump} jump";
    expect(resolveKeys(list)).not.toContain("{k:");
    expect(resolveKeys(list)).not.toContain(KEY_MARK);
  });

  it("is unchanged with a keyboard", () => {
    setTouchUi(false);
    expect(resolveKeys("{k:bike} Ride")).toMatch(/^\S+ Ride$/);
  });
});

describe("touchProse", () => {
  it("rewrites key phrases for a touch screen and keeps the sentence whole", () => {
    setTouchUi(true);
    expect(touchProse("Walk anywhere, or press {k:campusPassport} to open your passport.")).toBe("Walk anywhere, or open your passport.");
    expect(touchProse("Ouvrez la carte ({k:toggleMap}) pour voir")).toBe("Ouvrez la carte pour voir");
    expect(touchProse("Step onto one and press the action key to play a match")).toBe("Step onto one and play a match");
    expect(touchProse("Montez et appuyez sur la touche d’action pour jouer un match")).toBe("Montez et jouez un match");
    expect(touchProse("ou appuyez sur {k:campusPassport} pour ouvrir votre passeport")).toBe("ou ouvrez votre passeport");
    expect(touchProse("{k:bike} Ride")).toBe("Ride");
    expect(touchProse("Nothing to change here")).toBe("Nothing to change here");
  });

  it("returns every text untouched with a keyboard", () => {
    setTouchUi(false);
    expect(touchProse("or press {k:campusPassport} to open")).toBe("or press {k:campusPassport} to open");
  });

  it("a one-key sentence is never blanked by the short-prompt rule", () => {
    setTouchUi(true);
    expect(resolveKeys("Walk anywhere, or press {k:campusPassport} to open your passport.")).toBe("Walk anywhere, or open your passport.");
    expect(resolveKeys("Open the map ({k:toggleMap}) to see")).toBe("Open the map to see");
  });
});
