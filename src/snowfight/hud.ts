/**
 * The Snow fight HUD: a health bar with a hit counter in the transient band at the top (the same band the
 * tennis score uses, so it never overlaps the action bar or the touch dock), a soft full-screen snow splat on
 * a hit (a short still tint with reduced motion) and a subtle arc showing where the hit came from.
 */
import type { Language } from "../features/registry.ts";
import type { FightHud } from "./fight.ts";
import { fightStrings, type FightText } from "./strings.ts";
import "./snowfight.css";

export interface SnowFightHud {
  /** Call every rendered frame. */
  sync(hud: FightHud, language: Language): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  parent?.append(node);
  return node;
}

/** `stack` is the band for transient lines at the top; the splat and the arc are full-screen layers on `layer`. */
export function createSnowFightHud(stack: HTMLElement, layer: HTMLElement = document.body): SnowFightHud {
  const box = document.createElement("div");
  box.id = "snowfight-hud";
  box.hidden = true;
  box.setAttribute("role", "group");
  const row = el("div", "sf-row", box);
  const label = el("span", "sf-label", row);
  const bar = el("div", "sf-bar", row);
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100");
  const fill = el("div", "sf-fill", bar);
  const value = el("span", "sf-value", row);
  const hits = el("span", "sf-hits", row);
  const status = el("div", "sf-status", box);
  stack.prepend(box);

  const splat = el("div", "sf-splat", layer);
  splat.id = "snowfight-splat";
  splat.setAttribute("aria-hidden", "true");
  const arc = el("div", "sf-arc", layer);
  arc.id = "snowfight-dir";
  arc.setAttribute("aria-hidden", "true");

  let lastText = "";
  return {
    sync(hud, language) {
      const t = (key: FightText): string => fightStrings[key][language];
      box.hidden = !hud.on;
      if (!hud.on) {
        splat.style.opacity = "0";
        arc.style.opacity = "0";
        return;
      }
      const text = `${language}|${hud.hp}|${hud.score.hits}|${hud.snowedUnder}|${hud.grace > 0}|${hud.live}|${hud.calm > 0}`;
      if (text !== lastText) {
        lastText = text;
        label.textContent = t("health");
        value.textContent = `${hud.hp}`;
        hits.textContent = `${t("hits")} ${hud.score.hits}`;
        bar.setAttribute("aria-valuenow", String(hud.hp));
        bar.setAttribute("aria-label", t("health"));
        status.textContent = hud.snowedUnder ? t("snowed") : hud.calm > 0 && hud.live ? t("tip") : hud.grace > 0 && hud.live ? t("protected") : "";
        box.classList.toggle("sf-down", hud.snowedUnder);
      }
      const pct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
      fill.style.width = `${pct}%`;
      fill.style.background = `hsl(${Math.round(pct * 1.2)} 70% 50%)`;
      box.classList.toggle("sf-low", pct <= 30);
      // Reduced motion: a short static tint (on, then off), no fade.
      const still = document.documentElement.classList.contains("reduced-motion");
      splat.style.opacity = hud.flash > 0.01 ? (still ? (hud.flash > 0.5 ? "1" : "0") : String(Math.min(1, hud.flash))) : "0";
      if (hud.hitIndicator > 0.01) {
        arc.style.opacity = String(0.7 * hud.hitIndicator);
        arc.style.transform = `translate(-50%, -50%) rotate(${hud.hitAngle}rad)`;
      } else arc.style.opacity = "0";
    },
  };
}
