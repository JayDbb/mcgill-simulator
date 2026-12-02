import { FocusTrap } from "./focusTrap.ts";

export type SettingsTab = "controls" | "character" | "fun" | "display" | "online";

export class SettingsSheet {
  private readonly root: HTMLElement;
  private readonly tabs: HTMLElement;
  private readonly panels: Record<SettingsTab, HTMLElement>;
  private readonly trap: FocusTrap;
  private open = false;
  private tab: SettingsTab = "controls";
  private onClose: (() => void) | null = null;
  private onTab: ((tab: SettingsTab | null) => void) | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.root.setAttribute("inert", "");
    this.trap = new FocusTrap(root);
    this.tabs = root.querySelector("#settings-tabs") as HTMLElement;
    const controls = root.querySelector("#settings-controls") as HTMLElement;
    const character = root.querySelector("#settings-character") as HTMLElement;
    const fun = root.querySelector("#settings-fun") as HTMLElement;
    const display = root.querySelector("#settings-display") as HTMLElement;
    const online = root.querySelector("#settings-online") as HTMLElement;
    if (!this.tabs || !controls || !character || !fun || !display || !online) {
      throw new Error("Settings sheet is missing tabs");
    }
    this.panels = { controls, character, fun, display, online };

    this.tabs.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-tab]");
      if (!button?.dataset.tab) return;
      if (
        button.dataset.tab === "controls" ||
        button.dataset.tab === "character" ||
        button.dataset.tab === "fun" ||
        button.dataset.tab === "display" ||
        button.dataset.tab === "online"
      ) {
        this.setTab(button.dataset.tab);
      }
    });
    root.querySelector("#settings-resume")?.addEventListener("click", () => this.hide());
    window.addEventListener("keydown", (event) => {
      if (!this.open || event.code !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      this.hide();
    });
    this.setTab("controls");
  }

  onClosed(handler: () => void): void {
    this.onClose = handler;
  }

  /** Called with the tab on screen whenever it changes, and with null when the sheet closes. */
  onTabShown(handler: (tab: SettingsTab | null) => void): void {
    this.onTab = handler;
  }

  isOpen(): boolean {
    return this.open;
  }

  show(tab: SettingsTab = this.tab): void {
    this.open = true;
    this.root.hidden = false;
    this.setTab(tab);
    this.trap.activate();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.root.hidden = true;
    this.trap.deactivate();
    this.onTab?.(null);
    this.onClose?.();
  }

  toggle(): void {
    if (this.open) this.hide();
    else this.show();
  }

  private setTab(tab: SettingsTab): void {
    this.tab = tab;
    for (const button of this.tabs.querySelectorAll<HTMLButtonElement>("[data-tab]")) {
      const active = button.dataset.tab === tab;
      button.setAttribute("aria-selected", active ? "true" : "false");
      button.classList.toggle("is-active", active);
    }
    for (const [name, panel] of Object.entries(this.panels) as [SettingsTab, HTMLElement][]) {
      panel.hidden = name !== tab;
    }
    if (this.open) this.onTab?.(tab);
  }
}
