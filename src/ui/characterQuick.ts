/**
 * FEAT-224: the Character tab's first screen (presets, skin tone, randomise, undo, reset, and the
 * "More options" fold) and the title screen's "Customise your look" link. The markup is static in
 * index.html; this only fills in swatch colours and wires the buttons.
 */
import { OUTFITS } from "../render/character/colorways.ts";
import { HAIR_COLOR_HEX, SKIN_HEX, SKINS, readLook, type SkinName } from "../render/character/look.ts";
import { PRESETS, lookColors, matchingPreset, randomLook } from "../render/character/presets.ts";
import type { CharacterSettings } from "./characterSettings.ts";
import type { Message } from "./locale.ts";

const LINK_KEY = "mcgill.customiseLink.v1";

export interface CharacterQuick {
  /** Shows the current settings in the pressed states, and whether Undo has anything to undo. */
  sync(settings: CharacterSettings, canUndo: boolean): void;
}

export interface QuickHooks {
  /** Applies a whole new set of settings (the name is kept by the caller's `next`). */
  choose(next: CharacterSettings): void;
  undo(): void;
  reset(): void;
  /** Sets a button's text from a message key, so a language change keeps it. */
  setText(element: HTMLElement, message: Message): void;
}

export function mountCharacterQuick(root: HTMLElement, getSettings: () => CharacterSettings, hooks: QuickHooks): CharacterQuick {
  const cards = [...root.querySelectorAll<HTMLButtonElement>("[data-preset]")];
  for (const card of cards) {
    const preset = PRESETS.find((p) => p.id === card.dataset.preset);
    if (!preset) continue;
    const colors = lookColors(preset.outfit, preset.look);
    const dots = card.querySelectorAll<HTMLElement>(".preset-swatches i");
    [OUTFITS[preset.outfit].coat, colors.trousers, HAIR_COLOR_HEX[preset.look.hairColor], colors.skin].forEach((color, i) => {
      if (dots[i]) dots[i]!.style.background = color;
    });
    card.addEventListener("click", () => hooks.choose({ ...getSettings(), outfit: preset.outfit, ...preset.look }));
  }
  const radios = [...root.querySelectorAll<HTMLInputElement>("input[name=character-skin]")];
  for (const radio of radios) {
    const tone = radio.value as SkinName;
    const dot = radio.nextElementSibling;
    if (SKINS.includes(tone) && dot instanceof HTMLElement) dot.style.background = SKIN_HEX[tone];
    radio.addEventListener("change", () => {
      if (radio.checked) hooks.choose({ ...getSettings(), skin: tone });
    });
  }
  let counter = 0;
  const randomise = root.querySelector<HTMLButtonElement>("#character-randomise")!;
  randomise.addEventListener("click", () => {
    counter += 1;
    const pick = randomLook((Date.now() ^ Math.imul(counter, 0x9e3779b1)) >>> 0);
    hooks.choose({ ...getSettings(), outfit: pick.outfit, ...pick.look });
  });
  const undo = root.querySelector<HTMLButtonElement>("#character-undo")!;
  undo.addEventListener("click", hooks.undo);
  root.querySelector<HTMLButtonElement>("#character-reset")!.addEventListener("click", hooks.reset);

  const toggle = root.querySelector<HTMLButtonElement>("#character-more-toggle")!;
  const more = root.querySelector<HTMLElement>("#character-more")!;
  toggle.addEventListener("click", () => {
    const open = more.hidden;
    more.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    hooks.setText(toggle, open ? "characterLess" : "characterMore");
  });

  return {
    sync(settings, canUndo) {
      const look = readLook(settings);
      const current = matchingPreset(settings.outfit, look);
      for (const card of cards) card.setAttribute("aria-pressed", String(card.dataset.preset === current?.id));
      for (const radio of radios) radio.checked = radio.value === look.skin;
      undo.disabled = !canUndo;
    },
  };
}

/** The title screen's quiet link. Hidden for good once dismissed or used. */
export function mountTitleCustomise(box: HTMLElement, open: HTMLButtonElement, dismiss: HTMLButtonElement, show: () => void): void {
  let dismissed = false;
  try {
    dismissed = localStorage.getItem(LINK_KEY) === "1";
  } catch {
    // Storage is unavailable: the link shows every visit.
  }
  box.hidden = dismissed;
  const remember = (): void => {
    try {
      localStorage.setItem(LINK_KEY, "1");
    } catch {
      // The link comes back next visit.
    }
  };
  open.addEventListener("click", () => {
    remember();
    show();
  });
  dismiss.addEventListener("click", () => {
    remember();
    box.hidden = true;
  });
}
