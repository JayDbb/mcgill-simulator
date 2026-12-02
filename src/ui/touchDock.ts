/**
 * The touch dock: one bottom-right grid that holds every round touch button (Jump, Bike, Menu, Emote, Photo,
 * Chat and the buttons features declare). Buttons fill it column by column from the bottom right corner, so
 * the thumb's own buttons come first; the grid grows leftward only as far as the sticks leave room, and its
 * height stops under the top-right panels (`--dock-top`, the distance from the top of the screen that is kept clear). A button that does not fit is collapsed (the quick menu lists the
 * same features, so nothing is lost). Positions never depend on which buttons are shown, so no two overlap.
 */

/** Space kept between the dock and the stick, in px. */
const STICK_GAP = 12;
/** Most buttons in one column: the thumb reaches about this far up from the bottom corner. */
const MAX_ROWS = 4;
/** Most columns: more would crowd the prompt line in the middle and the stick; the rest wait in the quick menu. */
const MAX_COLS = 3;
/** While the emote list is open only the Emote button stays beside it. */
const EMOTE_MENU = ".touch-emote-menu";

export interface TouchDock {
  readonly element: HTMLElement;
  /** Re-lays the dock out now (it also follows size and button changes by itself). */
  layout(): void;
}

/** Buttons that are never collapsed, then those of running features, then the rest in the order added. */
function rank(button: HTMLElement): number {
  if (button.dataset.dockPrimary === "1") return 0;
  if (button.dataset.dockPinned === "1") return 1;
  return 2;
}

export function createTouchDock(parent: HTMLElement, stick: HTMLElement): TouchDock {
  const element = document.createElement("div");
  element.id = "touch-dock";
  parent.append(element);

  // A zero-width ruler: its height is the clear band under the top of the screen, whatever the safe-area units.
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;top:0;right:0;width:0;visibility:hidden;pointer-events:none";
  element.append(probe);

  const slots = (): HTMLElement[] =>
    [...element.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child !== probe && !child.matches(EMOTE_MENU));

  const layout = (): void => {
    if (parent.hidden) return;
    const unit = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const size = 3.6 * unit;
    const gap = 0.7 * unit;
    const menu = element.querySelector<HTMLElement>(EMOTE_MENU);
    const menuOpen = !!menu && !menu.hidden;
    const rightEdge = innerWidth - parseFloat(getComputedStyle(element).right || "0");
    const bottomEdge = innerHeight - parseFloat(getComputedStyle(element).bottom || "0");
    const stickRight = stick.getBoundingClientRect().right;
    const menuWidth = menuOpen ? menu.offsetWidth + gap : 0;
    probe.style.height = "var(--dock-top, 0px)";
    const topReserve = probe.offsetHeight;
    const maxRows = Math.max(1, Math.min(MAX_ROWS, Math.floor((bottomEdge - topReserve + gap) / (size + gap))));
    const maxCols = Math.max(1, Math.min(MAX_COLS, Math.floor((rightEdge - menuWidth - stickRight - STICK_GAP + gap) / (size + gap))));
    const capacity = maxRows * maxCols;

    const shown = slots().filter((button) => !button.hidden);
    for (const button of slots()) button.removeAttribute("data-collapsed");
    const ordered = shown
      .map((button, index) => ({ button, index }))
      .sort((a, b) => rank(a.button) - rank(b.button) || a.index - b.index)
      .map((entry) => entry.button);
    const keep = menuOpen ? ordered.filter((button) => button.matches(".touch-emote")) : ordered.slice(0, capacity);
    for (const button of ordered) if (!keep.includes(button)) button.dataset.collapsed = "1";
    // Bottom right first: Bike, Jump, Menu, then running features, then the rest in the order added.
    const placed = keep;
    const rows = Math.min(maxRows, Math.max(1, placed.length));
    const cols = Math.max(1, Math.ceil(placed.length / rows));
    element.style.setProperty("--dock-rows", String(rows));
    element.style.setProperty("--dock-cols", String(cols));
    placed.forEach((button, i) => {
      button.style.gridColumn = String(cols - Math.floor(i / rows));
      button.style.gridRow = String(rows - (i % rows));
    });
  };

  let queued = false;
  const schedule = (): void => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      layout();
    });
  };
  new MutationObserver((records) => {
    // Our own writes (grid placement, collapse flags) must not re-trigger the pass.
    if (records.some((r) => r.type === "childList" || (r.type === "attributes" && (r.attributeName === "hidden" || r.attributeName?.startsWith("data-dock"))))) schedule();
  }).observe(element, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "data-dock-primary", "data-dock-pinned"] });
  addEventListener("resize", schedule);
  return { element, layout };
}
