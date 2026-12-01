/** Two extra touch buttons, added to the game's touch controls and shown only when they would work. */
import type { Locale } from "../ui/locale.ts";
import type { Activities } from "./activities.ts";

export function addActivityButtons(root: HTMLElement, locale: Locale, activities: Activities): { sync(): void } {
  const make = (name: "sled" | "snow", press: () => void): HTMLButtonElement => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `touch-btn touch-${name}`;
    button.hidden = true;
    locale.setText(button, name === "sled" ? "touchSled" : "touchSnow");
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      press();
    });
    root.append(button);
    return button;
  };
  const sled = make("sled", () => activities.pressSled());
  const snow = make("snow", () => activities.pressSnowball());
  return {
    sync() {
      if (root.hidden) return;
      sled.hidden = !activities.sledOffered();
      snow.hidden = !activities.snowOffered();
    },
  };
}
