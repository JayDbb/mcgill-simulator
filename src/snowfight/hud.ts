/**
 * The Snow fight HUD: a compact pixel health bar at the bottom (centred above the action bar; above the dock on
 * touch), ten segments of 10 HP, a snowflake at the left, colour from teal-green through amber to warm red, a
 * lighter ghost trail on damage, a gentle pulse under 25 HP (flat with reduced motion), and a hit pill that
 * appears after the first hit. Also a soft full-screen snow splat on a hit and a subtle arc showing where it came from.
 */
import type { Language } from "../features/registry.ts";
import { PALETTE } from "../render/tokens.ts";
import type { FightHud } from "./fight.ts";
import { fightStrings, type FightText } from "./strings.ts";
import { touchUi } from "../ui/touchHints.ts";
import { createDamageWatch, healthColor, healthTier, LOW_HEALTH } from "./healthFx.ts";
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

/** `host` is the HUD layer the bar sits on (fixed at the bottom); the splat and the arc are full-screen layers on `layer`. */
export function createSnowFightHud(host: HTMLElement, layer: HTMLElement = document.body): SnowFightHud {
  const box = document.createElement("div");
  box.id = "snowfight-hud";
  box.hidden = true;
  box.setAttribute("role", "group");
  box.style.setProperty("--sf-ok", PALETTE.verdigris);
  box.style.setProperty("--sf-mid", PALETTE.warmLight);
  box.style.setProperty("--sf-snow", PALETTE.snowLight);
  box.style.setProperty("--sf-shade", PALETTE.deepShadow);
  const status = el("div", "sf-status", box);
  const low = el("div", "sf-low", box);
  low.hidden = true;
  low.setAttribute("role", "status");
  const row = el("div", "sf-row", box);
  const icon = el("span", "sf-icon", row);
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "❄";
  const bar = el("div", "sf-bar", row);
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-valuemin", "0");
  const ghost = el("div", "sf-ghost", bar);
  const fill = el("div", "sf-fill", bar);
  const value = el("span", "sf-value", row);
  const hits = el("span", "sf-hits", row);
  hits.hidden = true;
  const dmg = el("span", "sf-dmg", box);
  dmg.setAttribute("aria-hidden", "true");
  // On a narrow phone the prompt line, the bike hint and this bar stack in #hud-notices (src/snowfight/snowfight.css), so they cannot overlap.
  (host.querySelector("#hud-notices") ?? host).append(box);

  const splat = el("div", "sf-splat", layer);
  splat.id = "snowfight-splat";
  splat.setAttribute("aria-hidden", "true");
  const edge = el("div", "sf-edge", layer);
  edge.id = "snowfight-edge";
  edge.setAttribute("aria-hidden", "true");
  edge.addEventListener("animationend", () => edge.classList.remove("sf-warn"));
  const arc = el("div", "sf-arc", layer);
  arc.id = "snowfight-dir";
  arc.setAttribute("aria-hidden", "true");

  let lastText = "";
  let lastOn = false;
  const watch = createDamageWatch();
  /** Restart a one-shot CSS animation on `node` (the class is removed, layout flushed, then added again). */
  const replay = (node: HTMLElement, cls: string): void => {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  };
  return {
    sync(hud, language) {
      const t = (key: FightText): string => fightStrings[key][language];
      box.hidden = !hud.on;
      if (hud.on !== lastOn) {
        lastOn = hud.on;
        document.body.classList.toggle("snowfight-on", hud.on);
      }
      // Every health loss (NPC ball, a peer's ball decided by the server) shows up here as a drop in hp.
      const lost = watch.update(hud.hp, hud.on);
      if (!hud.on) {
        splat.style.opacity = "0";
        edge.classList.remove("sf-warn");
        arc.style.opacity = "0";
        return;
      }
      const text = `${language}|${hud.hp}|${hud.score.hits}|${hud.snowedUnder}|${hud.grace > 0}|${hud.live}|${hud.calm > 0}`;
      if (text !== lastText) {
        lastText = text;
        value.textContent = `${hud.hp}`;
        hits.hidden = hud.score.hits <= 0;
        hits.textContent = `${t("hits")} ${hud.score.hits}`;
        bar.setAttribute("aria-valuemax", String(hud.maxHp));
        bar.setAttribute("aria-valuenow", String(hud.hp));
        bar.setAttribute("aria-valuetext", `${hud.hp} / ${hud.maxHp}`);
        bar.setAttribute("aria-label", t("health"));
        box.title = `${t("health")} ${hud.hp}`;
        status.textContent = hud.snowedUnder ? t("snowed") : hud.calm > 0 && hud.live ? t(touchUi() ? "tipTouch" : "tip") : hud.grace > 0 && hud.live ? t("protected") : "";
        box.classList.toggle("sf-down", hud.snowedUnder);
      }
      const pct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
      fill.style.width = `${pct}%`;
      // The ghost lags behind the fill (CSS transition delay) so a hit leaves a lighter trail.
      ghost.style.width = `${pct}%`;
      const tier = healthTier(pct / 100);
      box.dataset.tier = tier;
      box.style.setProperty("--sf-color", healthColor(pct / 100));
      const isLow = pct / 100 <= LOW_HEALTH && hud.hp > 0;
      box.classList.toggle("sf-pulse", isLow);
      edge.classList.toggle("sf-low-edge", isLow && !hud.snowedUnder);
      low.hidden = !(isLow || hud.snowedUnder);
      low.textContent = hud.snowedUnder ? t("knockedOut") : isLow ? t("lowHealth") : "";
      if (lost > 0) {
        dmg.textContent = `-${Math.round(lost)}`;
        replay(dmg, "sf-dmg-on");
        replay(edge, "sf-warn");
        replay(row, "sf-shake");
      }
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
